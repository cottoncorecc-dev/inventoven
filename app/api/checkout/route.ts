import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireApiCustomer } from "@/lib/auth/guards";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import {
  createGoPayFastCheckoutSession,
  createStripeCheckoutSession,
  isCloudinaryConfigured,
  resolveProviderSettlementQuote,
  uploadReceiptToCloudinary,
} from "@/lib/payments/providers";
import { checkoutRequestSchema } from "@/lib/validation/schemas";
import { ActivityLog } from "@/models/ActivityLog";
import { Business } from "@/models/Business";
import { BusinessMembership } from "@/models/BusinessMembership";
import { Currency } from "@/models/Currency";
import { Notification } from "@/models/Notification";
import { Payment } from "@/models/Payment";
import { Plan } from "@/models/Plan";
import { Subscription } from "@/models/Subscription";
import { SystemSetting } from "@/models/SystemSetting";
import type { CurrencyConfig, PlanConfig } from "@/types";

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ctx = await requireApiCustomer(req);
  if (!ctx) {
    return NextResponse.json(
      { error: "Please sign in with a business account to complete checkout." },
      { status: 401 }
    );
  }

  try {
    await ensureBaseCatalogSeeded();

    const contentType = req.headers.get("content-type") || "";
    let planCode = "";
    let displayCurrency = "PKR";
    let provider = "manual_bank_transfer";
    let businessIdInput = "";
    let intent = "buy";
    let manualChannel = "bank";
    let manualReference = "";
    let senderName = "";
    let paymentDateInput = "";
    let acceptTerms = true;
    let receiptFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      planCode = String(formData.get("planCode") ?? "");
      displayCurrency = String(formData.get("displayCurrency") ?? "PKR");
      provider = String(formData.get("provider") ?? "manual_bank_transfer");
      businessIdInput = String(formData.get("businessId") ?? "");
      intent = String(formData.get("intent") ?? "buy");
      manualChannel = String(formData.get("manualChannel") ?? "bank");
      manualReference = String(formData.get("manualReference") ?? "");
      senderName = String(formData.get("senderName") ?? "");
      paymentDateInput = String(formData.get("paymentDate") ?? "");
      acceptTerms = String(formData.get("acceptTerms") ?? "true") !== "false";
      const fileEntry = formData.get("receipt");
      if (fileEntry instanceof File && fileEntry.size > 0) {
        receiptFile = fileEntry;
      }
    } else {
      const body = await req.json();
      planCode = String(body.planCode ?? "");
      displayCurrency = String(body.displayCurrency ?? "PKR");
      provider = String(body.provider ?? "manual_bank_transfer");
      businessIdInput = String(body.businessId ?? "");
      intent = String(body.intent ?? "buy");
      manualChannel = String(body.manualChannel ?? "bank");
      manualReference = String(body.manualReference ?? "");
      senderName = String(body.senderName ?? "");
      paymentDateInput = String(body.paymentDate ?? "");
      acceptTerms = body.acceptTerms !== false;
    }

    if (!acceptTerms) {
      return NextResponse.json(
        { error: "Please accept the Terms and Conditions and Refund Policy to continue." },
        { status: 400 }
      );
    }

    // Resolve target workspace with strict active membership verification
    let targetBusiness = ctx.business;
    if (businessIdInput && businessIdInput !== String(ctx.business._id)) {
      if (!mongoose.Types.ObjectId.isValid(businessIdInput)) {
        return NextResponse.json(
          { error: "Invalid business workspace ID." },
          { status: 400 }
        );
      }
      const targetMembership = await BusinessMembership.findOne({
        userId: ctx.user._id,
        businessId: businessIdInput,
        status: "active",
      }).lean();
      if (!targetMembership) {
        return NextResponse.json(
          { error: "You do not have access to the selected business workspace." },
          { status: 403 }
        );
      }
      const foundBiz = await Business.findById(businessIdInput).lean();
      if (!foundBiz || foundBiz.status === "suspended") {
        return NextResponse.json(
          { error: "Selected business workspace is unavailable." },
          { status: 403 }
        );
      }
      targetBusiness = foundBiz;
    }

    const plan = await Plan.findOne({
      code: planCode,
      isActive: true,
    }).lean();
    if (!plan) {
      return NextResponse.json({ error: "Selected plan not found." }, { status: 404 });
    }

    let subscription = await Subscription.findOne({ businessId: targetBusiness._id });
    if (!subscription) {
      subscription = await Subscription.create({
        businessId: targetBusiness._id,
        status: "Pending Payment",
      });
    }

    // Handle 7-day free trial activation from checkout for eligible pending workspaces
    if (intent === "trial") {
      if (subscription.status === "Active" || subscription.status === "Lifetime") {
        return NextResponse.json(
          { error: "This workspace already has an active paid plan." },
          { status: 409 }
        );
      }
      if (targetBusiness.trialUsed && subscription.status !== "Trial") {
        return NextResponse.json(
          {
            error:
              "A 7-day free trial has already been used for this business. Please choose Buy Now to activate a plan.",
          },
          { status: 409 }
        );
      }

      const trialSettingDoc = await SystemSetting.findOne({ key: "trial_settings" }).lean();
      const trialDays =
        (trialSettingDoc?.value as { trialDurationDays?: number } | undefined)
          ?.trialDurationDays ?? 7;

      if (subscription.status !== "Trial") {
        const now = new Date();
        const trialEndAt = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);
        subscription.planId = plan._id;
        subscription.planCode = plan.code;
        subscription.billingType = plan.billingType;
        subscription.status = "Trial";
        subscription.trialStartAt = now;
        subscription.trialEndAt = trialEndAt;
        await subscription.save();

        await Business.updateOne(
          { _id: targetBusiness._id },
          { $set: { trialUsed: true } }
        );

        await sendTransactionalEmail({
          to: targetBusiness.email,
          eventType: "trial_activated",
          subject: `Your ${trialDays}-day INVENTOVEN free trial is active`,
          heading: `${trialDays}-Day Free Trial Activated`,
          bodyLines: [
            `Your free trial for ${plan.name} is active until ${trialEndAt.toDateString()}.`,
          ],
          businessId: targetBusiness._id,
          userId: ctx.user._id,
          businessName: targetBusiness.name,
          planName: plan.name,
          amountLabel: "PKR 0 (7-Day Free Trial)",
          actionLabel: "Open Workspace",
          actionUrl: "/app/dashboard",
        });
      } else {
        subscription.planId = plan._id;
        subscription.planCode = plan.code;
        subscription.billingType = plan.billingType;
        await subscription.save();
      }

      return NextResponse.json({
        message: "7-day free trial activated for your workspace.",
        redirectTo: "/app/dashboard",
      });
    }

    const parsed = checkoutRequestSchema.safeParse({
      planCode,
      displayCurrency,
      provider,
      businessId: String(targetBusiness._id),
      manualChannel,
      manualReference,
      senderName,
      paymentDate: paymentDateInput,
      acceptTerms,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid checkout payload." },
        { status: 400 }
      );
    }

    const currencies = (await Currency.find({
      isActive: true,
    }).lean()) as unknown as CurrencyConfig[];

    const quote = resolveProviderSettlementQuote({
      plan: plan as unknown as Pick<
        PlanConfig,
        "basePrice" | "discountPercent" | "currencyOverrides"
      >,
      displayCurrency: parsed.data.displayCurrency,
      provider: parsed.data.provider,
      currencies,
    });

    if (!quote.isSupportedForCurrency) {
      return NextResponse.json(
        {
          error: `${quote.providerLabel} is not available for ${quote.displayCurrency}. Select a supported currency or payment method.`,
        },
        { status: 400 }
      );
    }

    const discountAmount =
      typeof plan.discountPercent === "number" && plan.discountPercent > 0
        ? Math.round((plan.basePrice * plan.discountPercent) / 100)
        : 0;

    if (parsed.data.provider === "manual_bank_transfer") {
      if (!parsed.data.manualReference || parsed.data.manualReference.length < 3) {
        return NextResponse.json(
          { error: "Transaction / transfer reference ID is required." },
          { status: 400 }
        );
      }
      if (!parsed.data.senderName || parsed.data.senderName.length < 2) {
        return NextResponse.json(
          { error: "Sender / account holder name is required." },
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
      let saved: { secureUrl: string; sanitizedOriginalName: string };
      try {
        saved = await uploadReceiptToCloudinary({
          businessId: String(targetBusiness._id),
          originalName: receiptFile.name,
          mimeType: receiptFile.type,
          buffer,
        });
      } catch (uploadErr) {
        return NextResponse.json(
          {
            error:
              uploadErr instanceof Error
                ? `Receipt upload failed: ${uploadErr.message}`
                : "Unable to upload receipt to Cloudinary.",
          },
          { status: 502 }
        );
      }

      const parsedPayDate = parsed.data.paymentDate
        ? new Date(parsed.data.paymentDate)
        : new Date();
      const paymentDate = Number.isNaN(parsedPayDate.getTime())
        ? new Date()
        : parsedPayDate;

      const payment = await Payment.create({
        businessId: targetBusiness._id,
        subscriptionId: subscription._id,
        userId: ctx.user._id,
        planCode: plan.code,
        planName: `${plan.name} (${plan.baseCurrency} ${quote.displayAmount.toLocaleString()})`,
        billingType: plan.billingType,
        provider: "manual_bank_transfer",
        manualChannel: parsed.data.manualChannel || "bank",
        displayCurrency: quote.displayCurrency,
        displayAmount: quote.displayAmount,
        paymentCurrency: quote.paymentCurrency,
        paymentAmount: quote.paymentAmount,
        paymentAmountMinor: quote.paymentAmountMinor,
        discountAmount,
        taxAmount: 0,
        paymentStatus: "pending_approval",
        manualReference: parsed.data.manualReference,
        senderName: parsed.data.senderName,
        paymentDate,
        receiptFilePath: saved.secureUrl,
        receiptOriginalName: saved.sanitizedOriginalName,
      });

      subscription.planId = plan._id;
      subscription.planCode = plan.code;
      subscription.billingType = plan.billingType;
      if (
        subscription.status === "Pending Payment" ||
        subscription.status === "Expired" ||
        subscription.status === "Cancelled" ||
        subscription.status === "Payment Failed"
      ) {
        subscription.status = "Pending Approval";
      }
      await subscription.save();

      await Notification.create({
        businessId: targetBusiness._id,
        targetRole: "owner",
        type: "system",
        title: "Manual Payment Proof Submitted",
        message: `Manual ${
          parsed.data.manualChannel === "wallet" ? "mobile wallet" : "bank transfer"
        } (${quote.paymentCurrency} ${quote.paymentAmount.toLocaleString()}, Ref: ${
          parsed.data.manualReference
        }) submitted for SaaS Admin verification.`,
        linkHref: `/payment-verification?paymentId=${String(payment._id)}`,
      }).catch(() => {});

      await ActivityLog.create({
        scope: "business",
        businessId: targetBusiness._id,
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
        action: "payment.manual_submitted",
        resourceType: "Payment",
        resourceId: String(payment._id),
        details: {
          planCode: plan.code,
          manualChannel: parsed.data.manualChannel || "bank",
          paymentCurrency: quote.paymentCurrency,
          paymentAmount: quote.paymentAmount,
          manualReference: parsed.data.manualReference,
          senderName: parsed.data.senderName,
        },
      });

      await sendTransactionalEmail({
        to: targetBusiness.email,
        eventType: "manual_submitted",
        subject: "Manual Payment Proof Submitted — Pending Verification",
        heading: "Manual Payment Submitted for Review",
        bodyLines: [
          `We received your manual ${
            parsed.data.manualChannel === "wallet" ? "mobile wallet" : "bank transfer"
          } receipt for ${plan.name}.`,
          `Reference: ${parsed.data.manualReference} · Sender: ${parsed.data.senderName}`,
          "Your subscription will activate automatically as soon as an authorized administrator verifies the receipt.",
        ],
        businessId: targetBusiness._id,
        userId: ctx.user._id,
        businessName: targetBusiness.name,
        planName: plan.name,
        amountLabel: `${quote.paymentCurrency} ${quote.paymentAmount.toLocaleString()}`,
        actionLabel: "Track Verification Status",
        actionUrl: `/payment-verification?paymentId=${String(payment._id)}`,
      });

      return NextResponse.json(
        {
          message:
            "Manual payment proof submitted and queued for SaaS Admin verification.",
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
          error: `${quote.providerLabel} credentials are not configured in server environment variables. Configure gateway credentials or select Manual Bank / Wallet Payment.`,
        },
        { status: 503 }
      );
    }

    const payment = await Payment.create({
      businessId: targetBusiness._id,
      subscriptionId: subscription._id,
      userId: ctx.user._id,
      planCode: plan.code,
      planName: plan.name,
      billingType: plan.billingType,
      provider: parsed.data.provider,
      displayCurrency: quote.displayCurrency,
      displayAmount: quote.displayAmount,
      paymentCurrency: quote.paymentCurrency,
      paymentAmount: quote.paymentAmount,
      paymentAmountMinor: quote.paymentAmountMinor,
      discountAmount,
      taxAmount: 0,
      paymentStatus: "pending",
    });

    const baseUrl =
      process.env.APP_URL && process.env.APP_URL !== "MY_APP_URL"
        ? process.env.APP_URL.replace(/\/+$/, "")
        : req.nextUrl.origin;

    await sendTransactionalEmail({
      to: targetBusiness.email,
      eventType: "order_confirmation",
      subject: `INVENTOVEN Order Initialized — ${plan.name}`,
      heading: "Checkout Order Created",
      bodyLines: [
        `Your order for ${plan.name} via ${quote.providerLabel} has been initialized.`,
        "Your subscription activates immediately upon server webhook confirmation.",
      ],
      businessId: targetBusiness._id,
      userId: ctx.user._id,
      businessName: targetBusiness.name,
      planName: plan.name,
      amountLabel: `${quote.paymentCurrency} ${quote.paymentAmount.toLocaleString()}`,
      actionLabel: "View Order Status",
      actionUrl: `/payment-verification?paymentId=${String(payment._id)}`,
    });

    if (parsed.data.provider === "stripe") {
      const session = await createStripeCheckoutSession({
        paymentId: String(payment._id),
        businessId: String(targetBusiness._id),
        customerEmail: ctx.user.email,
        planCode: plan.code,
        planName: plan.name,
        billingType: plan.billingType,
        currency: quote.paymentCurrency,
        amountMinor: quote.paymentAmountMinor,
        successUrl: `${baseUrl}/payment-verification?paymentId=${String(
          payment._id
        )}&gateway=stripe&session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${baseUrl}/checkout?plan=${encodeURIComponent(
          plan.code
        )}&currency=${quote.displayCurrency}&cancelled=1`,
      });

      payment.providerSessionId = session.sessionId;
      await payment.save();

      return NextResponse.json(
        {
          message: "Redirecting to Stripe Checkout.",
          paymentId: String(payment._id),
          paymentStatus: payment.paymentStatus,
          redirectUrl: session.checkoutUrl,
        },
        { status: 201 }
      );
    }

    // GoPayFast hosted session
    const gpfSession = await createGoPayFastCheckoutSession({
      paymentId: String(payment._id),
      businessName: targetBusiness.name,
      customerEmail: ctx.user.email,
      customerPhone: targetBusiness.phone || ctx.user.phone || "03000000000",
      amountPKR: quote.paymentAmount,
      planName: plan.name,
      returnUrl: `${baseUrl}/payment-verification?paymentId=${String(
        payment._id
      )}&gateway=gopayfast`,
      cancelUrl: `${baseUrl}/checkout?plan=${encodeURIComponent(
        plan.code
      )}&currency=PKR&cancelled=1`,
    });

    if (gpfSession.fields.TOKEN) {
      payment.providerSessionId = gpfSession.fields.TOKEN;
      await payment.save();
    }

    return NextResponse.json(
      {
        message: "Redirecting to GoPayFast secure payment.",
        paymentId: String(payment._id),
        paymentStatus: payment.paymentStatus,
        redirectForm: gpfSession,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Checkout error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to process checkout submission.",
      },
      { status: 500 }
    );
  }
}
