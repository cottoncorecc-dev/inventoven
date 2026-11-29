import { NextRequest, NextResponse } from "next/server";
import { requireApiCustomer } from "@/lib/auth/guards";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import {
  isCloudinaryConfigured,
  resolveProviderSettlementQuote,
  uploadReceiptToCloudinary,
} from "@/lib/payments/providers";
import { checkoutRequestSchema } from "@/lib/validation/schemas";
import { ActivityLog } from "@/models/ActivityLog";
import { Currency } from "@/models/Currency";
import { Notification } from "@/models/Notification";
import { Payment } from "@/models/Payment";
import { Plan } from "@/models/Plan";
import { Subscription } from "@/models/Subscription";
import type { CurrencyConfig } from "@/types";

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ctx = await requireApiCustomer(req);
  if (!ctx) {
    return NextResponse.json(
      { error: "Please sign in with a business account to submit payment." },
      { status: 401 }
    );
  }

  try {
    await ensureBaseCatalogSeeded();

    const contentType = req.headers.get("content-type") || "";
    let planCode = "";
    let displayCurrency = "PKR";
    let provider = "manual_bank_transfer";
    let manualReference = "";
    let receiptFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      planCode = String(formData.get("planCode") ?? "");
      displayCurrency = String(formData.get("displayCurrency") ?? "PKR");
      provider = String(formData.get("provider") ?? "manual_bank_transfer");
      manualReference = String(formData.get("manualReference") ?? "");
      const fileEntry = formData.get("receipt");
      if (fileEntry instanceof File && fileEntry.size > 0) {
        receiptFile = fileEntry;
      }
    } else {
      const body = await req.json();
      planCode = String(body.planCode ?? "");
      displayCurrency = String(body.displayCurrency ?? "PKR");
      provider = String(body.provider ?? "manual_bank_transfer");
      manualReference = String(body.manualReference ?? "");
    }

    const parsed = checkoutRequestSchema.safeParse({
      planCode,
      displayCurrency,
      provider,
      manualReference,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid checkout payload." },
        { status: 400 }
      );
    }

    const plan = await Plan.findOne({
      code: parsed.data.planCode,
      isActive: true,
    }).lean();
    if (!plan) {
      return NextResponse.json({ error: "Selected plan not found." }, { status: 404 });
    }

    const currencies = (await Currency.find({ isActive: true }).lean()) as unknown as CurrencyConfig[];
    const quote = resolveProviderSettlementQuote({
      basePricePKR: plan.basePrice,
      displayCurrency: parsed.data.displayCurrency,
      provider: parsed.data.provider,
      currencies,
    });

    let subscription = await Subscription.findOne({ businessId: ctx.business._id });
    if (!subscription) {
      subscription = await Subscription.create({
        businessId: ctx.business._id,
        status: "Pending Payment",
      });
    }

    if (parsed.data.provider === "manual_bank_transfer") {
      if (!parsed.data.manualReference || parsed.data.manualReference.length < 3) {
        return NextResponse.json(
          { error: "Transaction reference is required for manual bank transfer." },
          { status: 400 }
        );
      }
      if (!receiptFile) {
        return NextResponse.json(
          { error: "Payment receipt screenshot upload is required." },
          { status: 400 }
        );
      }

      const maxBytes = 5 * 1024 * 1024;
      if (receiptFile.size > maxBytes) {
        return NextResponse.json(
          { error: "Receipt file must be 5MB or smaller." },
          { status: 400 }
        );
      }

      const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "application/pdf",
      ];
      if (!allowedTypes.includes(receiptFile.type)) {
        return NextResponse.json(
          { error: "Receipt must be a PNG, JPG, WEBP, or PDF file." },
          { status: 400 }
        );
      }

      if (!isCloudinaryConfigured()) {
        return NextResponse.json(
          {
            error:
              "Cloudinary receipt storage is not configured yet. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.",
          },
          { status: 503 }
        );
      }

      const buffer = Buffer.from(await receiptFile.arrayBuffer());
      const saved = await uploadReceiptToCloudinary({
        businessId: String(ctx.business._id),
        originalName: receiptFile.name,
        mimeType: receiptFile.type,
        buffer,
      });

      const payment = await Payment.create({
        businessId: ctx.business._id,
        subscriptionId: subscription._id,
        userId: ctx.user._id,
        planCode: plan.code,
        planName: `${plan.name} (${plan.baseCurrency} ${plan.basePrice.toLocaleString()})`,
        provider: "manual_bank_transfer",
        displayCurrency: quote.displayCurrency,
        displayAmount: quote.displayAmount,
        paymentCurrency: quote.paymentCurrency,
        paymentAmount: quote.paymentAmount,
        paymentStatus: "pending_approval",
        manualReference: parsed.data.manualReference,
        receiptFilePath: saved.secureUrl,
        receiptOriginalName: saved.sanitizedOriginalName,
      });

      subscription.planId = plan._id;
      subscription.planCode = plan.code;
      if (subscription.status === "Expired" || subscription.status === "Cancelled") {
        subscription.status = "Pending Payment";
      }
      await subscription.save();

      await Notification.create({
        businessId: ctx.business._id,
        targetRole: "owner",
        type: "system",
        title: "Manual Payment Proof Submitted",
        message: `Manual transfer (${quote.paymentCurrency} ${quote.paymentAmount.toLocaleString()}, Ref: ${parsed.data.manualReference}) submitted for SaaS Admin verification.`,
        linkHref: `/payment-verification?paymentId=${String(payment._id)}`,
      }).catch(() => {});

      await ActivityLog.create({
        scope: "business",
        businessId: ctx.business._id,
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
        action: "payment.manual_submitted",
        resourceType: "Payment",
        resourceId: String(payment._id),
        details: {
          planCode: plan.code,
          paymentCurrency: quote.paymentCurrency,
          paymentAmount: quote.paymentAmount,
          manualReference: parsed.data.manualReference,
        },
      });

      return NextResponse.json(
        {
          message:
            "Manual payment proof submitted and queued for SaaS Admin verification. Subscription remains pending until approved.",
          paymentId: String(payment._id),
          paymentStatus: payment.paymentStatus,
          redirectTo: `/payment-verification?paymentId=${String(payment._id)}`,
        },
        { status: 201 }
      );
    }

    // Online gateways: Stripe / GoPayFast (activation occurs strictly via verified server webhooks)
    if (!quote.isConfigured) {
      return NextResponse.json(
        {
          error: `${quote.providerLabel} credentials are not configured in server environment variables. Online payment is not operational until credentials and webhook verification are configured.`,
        },
        { status: 503 }
      );
    }

    const payment = await Payment.create({
      businessId: ctx.business._id,
      subscriptionId: subscription._id,
      userId: ctx.user._id,
      planCode: plan.code,
      planName: `${plan.name} (${plan.baseCurrency} ${plan.basePrice.toLocaleString()})`,
      provider: parsed.data.provider,
      displayCurrency: quote.displayCurrency,
      displayAmount: quote.displayAmount,
      paymentCurrency: quote.paymentCurrency,
      paymentAmount: quote.paymentAmount,
      paymentStatus: "pending",
    });

    return NextResponse.json(
      {
        message: `${quote.providerLabel} payment record initialized in ${quote.paymentCurrency} ${quote.paymentAmount}. Activation occurs exclusively via server-side webhook verification.`,
        paymentId: String(payment._id),
        paymentStatus: payment.paymentStatus,
        redirectTo: `/payment-verification?paymentId=${String(payment._id)}`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Checkout error:", err);
    return NextResponse.json(
      { error: "Unable to process checkout submission." },
      { status: 500 }
    );
  }
}
