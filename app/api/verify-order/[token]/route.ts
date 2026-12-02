import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { processPublicOrderVerification } from "@/lib/services/sales";
import { Business } from "@/models/Business";
import { Customer } from "@/models/Customer";
import { OrderVerification } from "@/models/OrderVerification";
import { SalesOrder } from "@/models/SalesOrder";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json({ error: "Invalid verification token." }, { status: 400 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Verification service is temporarily unavailable." },
      { status: 503 }
    );
  }

  await connectDB();

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const verification = await OrderVerification.findOne({ tokenHash }).lean();

  if (!verification) {
    return NextResponse.json(
      { error: "Verification link not found or invalid." },
      { status: 404 }
    );
  }

  const isExpired =
    verification.status === "expired" ||
    (verification.status === "pending" &&
      new Date(verification.expiresAt).getTime() < Date.now());

  const [business, customer, order] = await Promise.all([
    Business.findById(verification.businessId).lean(),
    Customer.findById(verification.customerId).lean(),
    SalesOrder.findById(verification.salesOrderId).lean(),
  ]);

  if (!business || !customer || !order) {
    return NextResponse.json(
      { error: "Associated order details could not be loaded." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    verification: {
      id: String(verification._id),
      status: isExpired && verification.status === "pending" ? "expired" : verification.status,
      expiresAt: verification.expiresAt,
      usedAt: verification.usedAt,
      shopOwnerName: verification.shopOwnerName,
      comments: verification.comments,
      previousBalanceSnapshot: verification.previousBalanceSnapshot,
      orderAmountSnapshot: verification.orderAmountSnapshot,
      projectedBalanceSnapshot: verification.projectedBalanceSnapshot,
    },
    business: {
      name: business.name,
      phone: business.phone ?? "",
      email: business.email,
      address: business.address ?? "",
      city: business.city ?? "",
      defaultCurrency: business.defaultCurrency,
      terms:
        business.orderVerificationTerms ||
        business.termsAndConditions ||
        "By signing, you confirm the listed items, quantities, prices, and payable balance.",
    },
    customer: {
      shopName: customer.shopName,
      ownerName: customer.ownerName ?? "",
      phone: customer.phone,
      area: customer.area ?? "",
      currentBalance: customer.currentBalance,
    },
    order: {
      orderNumber: order.orderNumber,
      orderDate: order.orderDate,
      paymentTerms: order.paymentTerms,
      salesmanName: order.salesmanName ?? "Sales Representative",
      items: order.items,
      subtotal: order.subtotal,
      discountTotal: order.discountTotal,
      taxTotal: order.taxTotal,
      grandTotal: order.grandTotal,
      notes: order.notes ?? "",
    },
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return NextResponse.json({ error: "Invalid verification token." }, { status: 400 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Verification service is temporarily unavailable." },
      { status: 503 }
    );
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit({
    key: `verify-order:${ip}`,
    maxAttempts: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Too many verification attempts. Please retry in ${rl.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  try {
    await connectDB();
    const body = await req.json();
    const decision = body.decision === "rejected" ? "rejected" : "approved";
    const shopOwnerName = String(body.shopOwnerName || "").trim().slice(0, 120);
    const termsAccepted = Boolean(body.termsAccepted);
    const signatureData = body.signatureData ? String(body.signatureData) : undefined;
    const comments = body.comments ? String(body.comments).trim() : undefined;

    if (signatureData) {
      if (
        signatureData.length > 500_000 ||
        !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(signatureData)
      ) {
        return NextResponse.json(
          { error: "Invalid digital signature image format or size." },
          { status: 400 }
        );
      }
    }
    if (comments && comments.length > 1000) {
      return NextResponse.json(
        { error: "Comments cannot exceed 1000 characters." },
        { status: 400 }
      );
    }

    const result = await processPublicOrderVerification({
      rawToken: token,
      decision,
      shopOwnerName: shopOwnerName || (decision === "rejected" ? "Shop Owner" : ""),
      termsAccepted,
      signatureData,
      comments,
    });

    return NextResponse.json({
      message:
        decision === "approved"
          ? `Order ${result.order.orderNumber} digitally signed and approved.`
          : `Order ${result.order.orderNumber} rejected.`,
      status: result.verification.status,
      orderNumber: result.order.orderNumber,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Verification submission failed." },
      { status: 400 }
    );
  }
}
