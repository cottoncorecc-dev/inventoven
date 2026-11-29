import { NextRequest, NextResponse } from "next/server";
import {
  isCloudinaryConfigured,
  uploadMediaToCloudinary,
  type CloudinaryFolderSuffix,
} from "@/lib/payments/providers";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { hasApiPermission, logBusinessActivity } from "@/lib/services/rbac";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const ALLOWED_RECEIPT_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
]);

const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req);
  if (auth.error) return auth.error;
  const { ctx } = auth;

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      {
        error:
          "Cloudinary media storage is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.",
      },
      { status: 503 }
    );
  }

  try {
    const formData = await req.formData();
    const purpose = String(formData.get("purpose") || "product_images").trim();
    const fileEntry = formData.get("file");

    if (!(fileEntry instanceof File) || fileEntry.size <= 0) {
      return NextResponse.json(
        { error: "Select a valid image or receipt file to upload." },
        { status: 400 }
      );
    }

    if (fileEntry.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Uploaded file must be 5MB or smaller." },
        { status: 400 }
      );
    }

    let folderSuffix: CloudinaryFolderSuffix = "product_images";
    if (purpose === "business_logos") {
      if (ctx.membership.role !== "owner" && !hasApiPermission(ctx, "settings.manage")) {
        return NextResponse.json(
          { error: "Only owners/permitted admins can upload a business logo." },
          { status: 403 }
        );
      }
      folderSuffix = "business_logos";
    } else if (purpose === "expense_receipts") {
      if (!hasApiPermission(ctx, "accounts.write")) {
        return NextResponse.json(
          { error: "Permission denied (accounts.write)." },
          { status: 403 }
        );
      }
      folderSuffix = "expense_receipts";
    } else if (purpose === "product_images") {
      if (!hasApiPermission(ctx, "inventory.write")) {
        return NextResponse.json(
          { error: "Permission denied (inventory.write)." },
          { status: 403 }
        );
      }
      folderSuffix = "product_images";
    } else {
      return NextResponse.json({ error: "Invalid upload purpose." }, { status: 400 });
    }

    const allowedSet =
      folderSuffix === "expense_receipts"
        ? ALLOWED_RECEIPT_TYPES
        : ALLOWED_IMAGE_TYPES;
    if (!allowedSet.has(fileEntry.type)) {
      return NextResponse.json(
        {
          error:
            folderSuffix === "expense_receipts"
              ? "Expense receipt must be PNG, JPG, WEBP, or PDF."
              : "Image must be PNG, JPG, or WEBP.",
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await fileEntry.arrayBuffer());
    const uploaded = await uploadMediaToCloudinary({
      businessId: String(ctx.business._id),
      folderSuffix,
      originalName: fileEntry.name,
      mimeType: fileEntry.type,
      buffer,
    });

    await logBusinessActivity({
      businessId: ctx.business._id,
      actorUserId: ctx.user._id,
      actorEmail: ctx.user.email,
      action: `media.uploaded_${folderSuffix}`,
      resourceType: "CloudinaryMedia",
      resourceId: uploaded.publicId,
      details: {
        originalName: uploaded.sanitizedOriginalName,
        url: uploaded.secureUrl,
      },
    });

    return NextResponse.json(
      {
        message: "File uploaded to Cloudinary.",
        url: uploaded.secureUrl,
        originalName: uploaded.sanitizedOriginalName,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Business media upload error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Unable to upload file to Cloudinary.",
      },
      { status: 500 }
    );
  }
}
