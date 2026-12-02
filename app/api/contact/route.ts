import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { contactInquirySchema } from "@/lib/validation/schemas";
import { ContactInquiry } from "@/models/ContactInquiry";
import { SystemSetting } from "@/models/SystemSetting";

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const rl = checkRateLimit({
    key: `contact:${getClientIp(req)}`,
    maxAttempts: 10,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many inquiries submitted. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = await req.json();
    const parsed = contactInquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid inquiry submission.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "Database is not configured yet. Set MONGODB_URI to store contact inquiries in MongoDB.",
        },
        { status: 503 }
      );
    }

    await connectDB();
    const inquiry = await ContactInquiry.create({
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      phone: parsed.data.phone || undefined,
      businessName: parsed.data.businessName || undefined,
      subject: parsed.data.subject,
      message: parsed.data.message,
      status: "new",
    });

    const companySetting = await SystemSetting.findOne({ key: "company_info" }).lean();
    const supportEmail =
      (companySetting?.value as { supportEmail?: string } | undefined)?.supportEmail ||
      "support@devntomsolutions.com";

    await sendTransactionalEmail({
      to: supportEmail,
      eventType: "contact_inquiry",
      subject: `New INVENTOVEN Inquiry: ${parsed.data.subject}`,
      heading: "New Public Contact Inquiry",
      bodyLines: [
        `From: ${parsed.data.name} (${parsed.data.email})`,
        ...(parsed.data.phone ? [`Phone: ${parsed.data.phone}`] : []),
        ...(parsed.data.businessName ? [`Business: ${parsed.data.businessName}`] : []),
        `Subject: ${parsed.data.subject}`,
        `Message: ${parsed.data.message}`,
      ],
      businessName: parsed.data.businessName,
    });

    await sendTransactionalEmail({
      to: parsed.data.email.toLowerCase(),
      eventType: "contact_inquiry",
      subject: "We received your inquiry — INVENTOVEN by Devntom Solutions",
      heading: "Inquiry Received",
      bodyLines: [
        `Hello ${parsed.data.name},`,
        "Thank you for contacting Devntom Solutions regarding INVENTOVEN.",
        "Our team has logged your inquiry and will respond shortly.",
      ],
      businessName: parsed.data.businessName,
      actionLabel: "Explore Pricing",
      actionUrl: "/pricing",
    });

    return NextResponse.json(
      {
        message: "Thank you. Your inquiry has been received by Devntom Solutions.",
        inquiryId: String(inquiry._id),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Contact inquiry error:", err);
    return NextResponse.json(
      { error: "Unable to submit contact inquiry right now." },
      { status: 500 }
    );
  }
}
