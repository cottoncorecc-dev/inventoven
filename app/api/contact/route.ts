import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { contactInquirySchema } from "@/lib/validation/schemas";
import { ContactInquiry } from "@/models/ContactInquiry";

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
      subject: parsed.data.subject,
      message: parsed.data.message,
      status: "new",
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
