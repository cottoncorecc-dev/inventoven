import mongoose from "mongoose";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSaasAdmin } from "@/lib/auth/guards";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import {
  DEFAULT_ABOUT_CONTENT,
  DEFAULT_CONTACT_CONTENT,
  DEFAULT_FAQS,
  DEFAULT_FEATURES_CONTENT,
  DEFAULT_HOME_CONTENT,
  DEFAULT_PRICING_CONTENT,
  WEBSITE_CONTENT_KEYS,
  getWebsiteSectionContent,
} from "@/lib/website/content";
import { ActivityLog } from "@/models/ActivityLog";
import { ContactInquiry } from "@/models/ContactInquiry";
import { SystemSetting } from "@/models/SystemSetting";

const patchWebsiteSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save_section"),
    section: z.enum(["home", "features", "about", "contact", "pricing", "faqs"]),
    value: z.unknown(),
  }),
  z.object({
    action: z.literal("update_inquiry"),
    inquiryId: z
      .string()
      .trim()
      .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid inquiry ID."),
    status: z.enum(["new", "reviewed", "resolved"]),
  }),
]);

export async function GET(req: NextRequest) {
  const auth = await requireApiSaasAdmin(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  await ensureBaseCatalogSeeded();
  const [home, features, about, contact, pricing, faqs, inquiries] =
    await Promise.all([
      getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.home, DEFAULT_HOME_CONTENT),
      getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.features, DEFAULT_FEATURES_CONTENT),
      getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.about, DEFAULT_ABOUT_CONTENT),
      getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.contact, DEFAULT_CONTACT_CONTENT),
      getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.pricing, DEFAULT_PRICING_CONTENT),
      getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.faqs, DEFAULT_FAQS),
      ContactInquiry.find().sort({ createdAt: -1 }).limit(50).lean(),
    ]);

  return NextResponse.json({
    sections: { home, features, about, contact, pricing, faqs },
    inquiries: inquiries.map((q) => ({
      id: String(q._id),
      name: q.name,
      email: q.email,
      subject: q.subject,
      message: q.message,
      status: q.status,
      createdAt: q.createdAt,
    })),
  });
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
    const parsed = patchWebsiteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid CMS update payload." },
        { status: 400 }
      );
    }

    if (parsed.data.action === "update_inquiry") {
      const inquiry = await ContactInquiry.findByIdAndUpdate(
        parsed.data.inquiryId,
        { $set: { status: parsed.data.status } },
        { new: true }
      );
      if (!inquiry) {
        return NextResponse.json({ error: "Inquiry not found." }, { status: 404 });
      }
      await ActivityLog.create({
        scope: "saas_admin",
        actorUserId: auth.admin._id,
        actorEmail: auth.admin.email,
        action: "contact_inquiry.updated",
        resourceType: "ContactInquiry",
        resourceId: String(inquiry._id),
        details: { status: inquiry.status },
      });
      return NextResponse.json({ message: `Inquiry marked ${inquiry.status}.` });
    }

    const key = WEBSITE_CONTENT_KEYS[parsed.data.section];
    await SystemSetting.findOneAndUpdate(
      { key },
      { $set: { value: parsed.data.value, updatedBy: auth.admin._id } },
      { upsert: true }
    );

    await ActivityLog.create({
      scope: "saas_admin",
      actorUserId: auth.admin._id,
      actorEmail: auth.admin.email,
      action: `website.${parsed.data.section}_updated`,
      resourceType: "SystemSetting",
      resourceId: key,
    });

    revalidateTag("website-content", { expire: 0 });
    revalidatePath("/", "layout");

    return NextResponse.json({
      message: `Public ${parsed.data.section} website content published.`,
    });
  } catch (err) {
    console.error("SaaS Admin website PATCH error:", err);
    return NextResponse.json(
      { error: "Unable to publish website update." },
      { status: 500 }
    );
  }
}
