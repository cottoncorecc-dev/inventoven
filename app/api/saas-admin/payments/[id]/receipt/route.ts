import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { requireApiSaasAdmin } from "@/lib/auth/guards";
import { Payment } from "@/models/Payment";

function isTrustedCloudinaryUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "res.cloudinary.com" ||
        parsed.hostname.endsWith(".cloudinary.com"))
    );
  } catch {
    return false;
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSaasAdmin(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid payment ID." }, { status: 400 });
    }
    const payment = await Payment.findById(id).lean();
    if (!payment || !payment.receiptFilePath) {
      return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
    }

    if (!isTrustedCloudinaryUrl(payment.receiptFilePath)) {
      return NextResponse.json(
        { error: "Invalid receipt storage URL." },
        { status: 400 }
      );
    }

    const upstream = await fetch(payment.receiptFilePath, {
      cache: "no-store",
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Receipt file could not be retrieved from Cloudinary." },
        { status: 502 }
      );
    }

    const arrayBuffer = await upstream.arrayBuffer();
    const contentType =
      upstream.headers.get("content-type") || "application/octet-stream";

    const safeFileName = (payment.receiptOriginalName || "receipt")
      .replace(/[\r\n"\\]/g, "")
      .trim() || "receipt";

    return new NextResponse(Buffer.from(arrayBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${safeFileName}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Receipt file could not be loaded." },
      { status: 404 }
    );
  }
}
