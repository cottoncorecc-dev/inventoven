import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSaasAdmin } from "@/lib/auth/guards";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { ActivityLog } from "@/models/ActivityLog";
import { Currency } from "@/models/Currency";

const currencyUpdateSchema = z.object({
  code: z.enum(["PKR", "USD", "EUR", "GBP", "SAR", "AED"]),
  exchangeRateFromPKR: z.number().positive(),
  isActive: z.boolean(),
  supportedProviders: z
    .array(z.enum(["stripe", "gopayfast", "manual_bank_transfer"]))
    .optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiSaasAdmin(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }
  await ensureBaseCatalogSeeded();
  const currencies = await Currency.find().sort({ isDefault: -1, code: 1 }).lean();
  return NextResponse.json({ currencies });
}

export async function PATCH(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const auth = await requireApiSaasAdmin(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = currencyUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid currency payload." },
        { status: 400 }
      );
    }

    const updateFields: Record<string, unknown> = {
      exchangeRateFromPKR:
        parsed.data.code === "PKR" ? 1 : parsed.data.exchangeRateFromPKR,
      isActive: parsed.data.code === "PKR" ? true : parsed.data.isActive,
    };
    if (parsed.data.supportedProviders && parsed.data.supportedProviders.length > 0) {
      updateFields.supportedProviders = parsed.data.supportedProviders;
    }

    const updated = await Currency.findOneAndUpdate(
      { code: parsed.data.code },
      {
        $set: updateFields,
      },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json({ error: "Currency not found." }, { status: 404 });
    }

    await ActivityLog.create({
      scope: "saas_admin",
      actorUserId: auth.admin._id,
      actorEmail: auth.admin.email,
      action: "currency.updated",
      resourceType: "Currency",
      resourceId: updated.code,
      details: { exchangeRateFromPKR: updated.exchangeRateFromPKR },
    });

    revalidateTag("public-catalog", { expire: 0 });
    revalidatePath("/", "layout");

    return NextResponse.json({ message: "Currency updated.", currency: updated });
  } catch (err) {
    console.error("Currency update error:", err);
    return NextResponse.json(
      { error: "Unable to update currency." },
      { status: 500 }
    );
  }
}
