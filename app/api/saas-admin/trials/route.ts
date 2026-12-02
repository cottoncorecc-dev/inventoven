import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { TRIAL_DURATION_DAYS } from "@/config/constants";
import { requireApiSaasAdmin } from "@/lib/auth/guards";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { ActivityLog } from "@/models/ActivityLog";
import { Notification } from "@/models/Notification";
import { Subscription } from "@/models/Subscription";
import { SystemSetting } from "@/models/SystemSetting";

const patchTrialSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("settings"),
    trialDurationDays: z.coerce.number().int().min(1).max(90),
    autoActivateOnRegistration: z.boolean(),
    preventRepeatTrials: z.boolean(),
  }),
  z.object({
    mode: z.literal("extend_trial"),
    subscriptionId: z
      .string()
      .trim()
      .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid subscription ID."),
    extendDays: z.coerce.number().int().min(1).max(90),
  }),
]);

export async function GET(req: NextRequest) {
  const auth = await requireApiSaasAdmin(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  await ensureBaseCatalogSeeded();
  const [subs, settingDoc] = await Promise.all([
    Subscription.find({
      $or: [{ status: "Trial" }, { status: "Expired" }, { trialStartAt: { $ne: null } }],
    })
      .populate("businessId", "name email status")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
    SystemSetting.findOne({ key: "trial_settings" }).lean(),
  ]);

  const now = Date.now();
  const trialSettings = {
    trialDurationDays: TRIAL_DURATION_DAYS,
    autoActivateOnRegistration: true,
    preventRepeatTrials: true,
    ...(settingDoc?.value as Record<string, unknown> | undefined),
  };

  return NextResponse.json({
    trialSettings,
    trials: subs.map((s) => {
      const biz = s.businessId as unknown as {
        _id?: unknown;
        name?: string;
        email?: string;
        status?: string;
      } | null;
      const endMs = s.trialEndAt ? new Date(s.trialEndAt).getTime() : 0;
      const computedState =
        s.status === "Active" || s.status === "Lifetime"
          ? "Converted"
          : s.status === "Trial" && endMs > now
          ? "Active Trial"
          : "Expired";
      return {
        id: String(s._id),
        businessId: biz?._id ? String(biz._id) : String(s.businessId),
        businessName: biz?.name ?? "Business",
        ownerEmail: biz?.email ?? "—",
        trialStartAt: s.trialStartAt ?? null,
        trialEndAt: s.trialEndAt ?? null,
        status: s.status,
        computedState,
      };
    }),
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
    const parsed = patchTrialSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid trial request." },
        { status: 400 }
      );
    }

    if (parsed.data.mode === "settings") {
      await SystemSetting.findOneAndUpdate(
        { key: "trial_settings" },
        {
          $set: {
            value: {
              trialDurationDays: parsed.data.trialDurationDays,
              autoActivateOnRegistration: parsed.data.autoActivateOnRegistration,
              preventRepeatTrials: parsed.data.preventRepeatTrials,
            },
            updatedBy: auth.admin._id,
          },
        },
        { upsert: true }
      );

      await ActivityLog.create({
        scope: "saas_admin",
        actorUserId: auth.admin._id,
        actorEmail: auth.admin.email,
        action: "trial_settings.updated",
        resourceType: "SystemSetting",
        resourceId: "trial_settings",
        details: {
          trialDurationDays: parsed.data.trialDurationDays,
          autoActivateOnRegistration: parsed.data.autoActivateOnRegistration,
          preventRepeatTrials: parsed.data.preventRepeatTrials,
        },
      });

      return NextResponse.json({ message: "Trial configuration saved." });
    }

    const sub = await Subscription.findById(parsed.data.subscriptionId);
    if (!sub) {
      return NextResponse.json({ error: "Subscription not found." }, { status: 404 });
    }
    const baseMs = Math.max(
      Date.now(),
      sub.trialEndAt ? new Date(sub.trialEndAt).getTime() : Date.now()
    );
    sub.status = "Trial";
    sub.trialStartAt = sub.trialStartAt ?? new Date();
    sub.trialEndAt = new Date(baseMs + parsed.data.extendDays * 86400000);
    await sub.save();

    await Notification.create({
      businessId: sub.businessId,
      targetRole: "owner",
      type: "system",
      title: "Free Trial Extended",
      message: `Your INVENTOVEN free trial has been extended by ${parsed.data.extendDays} day(s) until ${sub.trialEndAt.toDateString()}.`,
      linkHref: "/app/dashboard",
    }).catch(() => {});

    await ActivityLog.create({
      scope: "saas_admin",
      businessId: sub.businessId,
      actorUserId: auth.admin._id,
      actorEmail: auth.admin.email,
      action: "trial.extended",
      resourceType: "Subscription",
      resourceId: String(sub._id),
      details: { extendDays: parsed.data.extendDays, trialEndAt: sub.trialEndAt },
    });

    return NextResponse.json({
      message: `Trial extended by ${parsed.data.extendDays} day(s).`,
    });
  } catch (err) {
    console.error("SaaS Admin trials PATCH error:", err);
    return NextResponse.json(
      { error: "Unable to save trial update." },
      { status: 500 }
    );
  }
}
