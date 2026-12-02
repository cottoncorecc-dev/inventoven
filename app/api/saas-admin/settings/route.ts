import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DEFAULT_BANK_DETAILS } from "@/config/constants";
import { requireApiSaasAdmin } from "@/lib/auth/guards";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { isCloudinaryConfigured } from "@/lib/payments/providers";
import { ActivityLog } from "@/models/ActivityLog";
import { EmailLog } from "@/models/EmailLog";
import { Notification } from "@/models/Notification";
import { SystemSetting } from "@/models/SystemSetting";

const SETTING_KEYS = [
  "company_info",
  "bank_details",
  "email_settings",
  "security_settings",
  "system_settings",
  "email_templates",
] as const;

const patchSettingSchema = z.object({
  key: z.enum(SETTING_KEYS),
  value: z.record(z.string(), z.unknown()),
});

const DEFAULT_TEMPLATES = {
  paymentApprovedSubject: "Your INVENTOVEN subscription is now active",
  paymentRejectedSubject: "Action required: Manual payment verification",
  trialExpirySubject: "Your INVENTOVEN 7-day free trial is expiring soon",
  welcomeSubject: "Welcome to INVENTOVEN by Devntom Solutions",
};

export async function GET(req: NextRequest) {
  const auth = await requireApiSaasAdmin(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  await ensureBaseCatalogSeeded();
  const [docs, notifications, emailLogs] = await Promise.all([
    SystemSetting.find({ key: { $in: [...SETTING_KEYS, "trial_settings"] } }).lean(),
    Notification.find()
      .populate("businessId", "name email")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
    EmailLog.find().sort({ createdAt: -1 }).limit(50).lean(),
  ]);

  const byKey = new Map(docs.map((d) => [d.key, d.value as Record<string, unknown>]));

  return NextResponse.json({
    settings: {
      company_info: {
        productName: "INVENTOVEN",
        companyName: "Devntom Solutions",
        supportEmail: "support@devntomsolutions.com",
        websiteUrl: process.env.APP_URL || "http://localhost:3000",
        ...(byKey.get("company_info") ?? {}),
      },
      bank_details: {
        ...DEFAULT_BANK_DETAILS,
        ...(byKey.get("bank_details") ?? {}),
      },
      email_settings: {
        smtpHost: "",
        smtpPort: 587,
        fromName: "INVENTOVEN · Devntom Solutions",
        fromEmail: "noreply@devntomsolutions.com",
        enabled: false,
        ...(byKey.get("email_settings") ?? {}),
        smtpPassConfigured: Boolean(
          (byKey.get("email_settings") as { smtpPass?: string } | undefined)?.smtpPass
        ),
        smtpPass: undefined,
      },
      security_settings: {
        enforceOriginCheck: true,
        rateLimitEnabled: true,
        sessionMaxDays: 30,
        passwordMinLength: 8,
        ...(byKey.get("security_settings") ?? {}),
      },
      system_settings: {
        maintenanceMode: false,
        defaultDisplayCurrency: "PKR",
        allowNewRegistrations: true,
        ...(byKey.get("system_settings") ?? {}),
      },
      email_templates: {
        ...DEFAULT_TEMPLATES,
        ...(byKey.get("email_templates") ?? {}),
      },
    },
    integrations: {
      stripeConfigured: Boolean(
        process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_WEBHOOK_SECRET?.trim()
      ),
      gopayfastConfigured: Boolean(
        process.env.GOPAYFAST_MERCHANT_ID?.trim() &&
          process.env.GOPAYFAST_SECURED_KEY?.trim()
      ),
      cloudinaryConfigured: isCloudinaryConfigured(),
      googleOauthConfigured: Boolean(
        process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
      ),
    },
    notifications: notifications.map((n) => {
      const biz = n.businessId as unknown as { name?: string; email?: string } | null;
      return {
        id: String(n._id),
        businessName: biz?.name ?? "Business",
        title: n.title,
        message: n.message,
        type: n.type,
        isRead: n.isRead,
        createdAt: n.createdAt,
      };
    }),
    emailLogs: emailLogs.map((e) => ({
      id: String(e._id),
      recipientEmail: e.recipientEmail,
      eventType: e.eventType,
      subject: e.subject,
      planName: e.planName ?? "",
      businessName: e.businessName ?? "",
      amountLabel: e.amountLabel ?? "",
      deliveryStatus: e.deliveryStatus,
      errorMessage: e.errorMessage ?? "",
      createdAt: e.createdAt,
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
    const parsed = patchSettingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings payload." },
        { status: 400 }
      );
    }

    const nextValue = { ...parsed.data.value };
    if (parsed.data.key === "email_settings" && !nextValue.smtpPass) {
      const existing = await SystemSetting.findOne({ key: "email_settings" }).lean();
      const prevPass = (existing?.value as { smtpPass?: string } | undefined)?.smtpPass;
      if (prevPass) nextValue.smtpPass = prevPass;
    }

    await SystemSetting.findOneAndUpdate(
      { key: parsed.data.key },
      { $set: { value: nextValue, updatedBy: auth.admin._id } },
      { upsert: true }
    );

    await ActivityLog.create({
      scope: "saas_admin",
      actorUserId: auth.admin._id,
      actorEmail: auth.admin.email,
      action: `system_setting.${parsed.data.key}_updated`,
      resourceType: "SystemSetting",
      resourceId: parsed.data.key,
    });

    revalidateTag("public-catalog", { expire: 0 });
    revalidatePath("/", "layout");

    return NextResponse.json({
      message: `${parsed.data.key.replace(/_/g, " ")} saved.`,
    });
  } catch (err) {
    console.error("SaaS Admin settings PATCH error:", err);
    return NextResponse.json(
      { error: "Unable to save system setting." },
      { status: 500 }
    );
  }
}
