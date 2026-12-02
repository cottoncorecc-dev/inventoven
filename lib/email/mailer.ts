import nodemailer from "nodemailer";
import type mongoose from "mongoose";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { EmailLog, type IEmailLog } from "@/models/EmailLog";
import { SystemSetting } from "@/models/SystemSetting";

export interface SendTransactionalEmailInput {
  to: string;
  eventType: IEmailLog["eventType"];
  subject: string;
  heading: string;
  bodyLines: string[];
  businessId?: mongoose.Types.ObjectId | string;
  userId?: mongoose.Types.ObjectId | string;
  planName?: string;
  businessName?: string;
  amountLabel?: string;
  actionLabel?: string;
  actionUrl?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolveAbsoluteUrl(relativeOrAbs?: string): string | undefined {
  if (!relativeOrAbs) return undefined;
  if (relativeOrAbs.startsWith("http://") || relativeOrAbs.startsWith("https://")) {
    return relativeOrAbs;
  }
  const base =
    process.env.APP_URL && process.env.APP_URL !== "MY_APP_URL"
      ? process.env.APP_URL.replace(/\/+$/, "")
      : "http://localhost:3000";
  return `${base}${relativeOrAbs.startsWith("/") ? "" : "/"}${relativeOrAbs}`;
}

export async function sendTransactionalEmail(
  input: SendTransactionalEmailInput
): Promise<{ status: "sent" | "queued_no_smtp" | "failed"; error?: string }> {
  if (!isDatabaseConfigured()) {
    return { status: "queued_no_smtp" };
  }

  await connectDB();

  const recipientEmail = input.to.trim().toLowerCase();
  const absoluteActionUrl = resolveAbsoluteUrl(input.actionUrl);

  let smtpHost = process.env.SMTP_HOST?.trim() || "";
  let smtpPort = Number(process.env.SMTP_PORT || 587);
  let smtpUser = process.env.SMTP_USER?.trim() || "";
  let smtpPass = process.env.SMTP_PASS?.trim() || "";
  let fromName = "INVENTOVEN · Devntom Solutions";
  let fromEmail = process.env.SMTP_FROM?.trim() || "noreply@devntomsolutions.com";
  let enabled = Boolean(smtpHost && smtpUser && smtpPass);

  const settingDoc = await SystemSetting.findOne({ key: "email_settings" }).lean();
  if (settingDoc?.value) {
    const val = settingDoc.value as {
      enabled?: boolean;
      smtpHost?: string;
      smtpPort?: number;
      smtpUser?: string;
      smtpPass?: string;
      fromName?: string;
      fromEmail?: string;
    };
    if (val.enabled && val.smtpHost && val.smtpPass) {
      enabled = true;
      smtpHost = val.smtpHost;
      smtpPort = Number(val.smtpPort || 587);
      smtpUser = val.smtpUser || fromEmail;
      smtpPass = val.smtpPass;
    }
    if (val.fromName) fromName = val.fromName;
    if (val.fromEmail) fromEmail = val.fromEmail;
  }

  let deliveryStatus: "sent" | "queued_no_smtp" | "failed" = "queued_no_smtp";
  let errorMessage: string | undefined;

  if (enabled && smtpHost && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      const metaRows = [
        input.businessName ? `Business: ${input.businessName}` : null,
        input.planName ? `Plan: ${input.planName}` : null,
        input.amountLabel ? `Amount: ${input.amountLabel}` : null,
      ].filter(Boolean) as string[];

      const textBody = [
        input.heading,
        "",
        ...input.bodyLines,
        ...(metaRows.length > 0 ? ["", ...metaRows] : []),
        ...(absoluteActionUrl
          ? ["", `${input.actionLabel || "Open INVENTOVEN"}: ${absoluteActionUrl}`]
          : []),
        "",
        "INVENTOVEN by Devntom Solutions",
      ].join("\n");

      const htmlBody = `
        <div style="font-family: Arial, sans-serif; color: #0F172A; max-width: 600px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 10px; overflow: hidden;">
          <div style="background: #0F294A; color: #FFFFFF; padding: 18px 24px;">
            <div style="font-size: 16px; font-weight: bold;">INVENTOVEN</div>
            <div style="font-size: 12px; color: #CBD5E1; margin-top: 2px;">by Devntom Solutions</div>
          </div>
          <div style="padding: 24px; background: #FFFFFF;">
            <h2 style="margin: 0 0 12px; font-size: 18px; color: #0F294A;">${escapeHtml(input.heading)}</h2>
            ${input.bodyLines
              .map(
                (line) =>
                  `<p style="margin: 0 0 10px; font-size: 14px; line-height: 1.55; color: #334155;">${escapeHtml(
                    line
                  )}</p>`
              )
              .join("")}
            ${
              metaRows.length > 0
                ? `<div style="margin: 16px 0; padding: 12px 16px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; font-size: 13px; color: #1E293B;">
                    ${metaRows.map((m) => `<div>${escapeHtml(m)}</div>`).join("")}
                   </div>`
                : ""
            }
            ${
              absoluteActionUrl
                ? `<div style="margin-top: 18px;">
                     <a href="${escapeHtml(
                       absoluteActionUrl
                     )}" style="display: inline-block; background: #0F294A; color: #FFFFFF; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-size: 13px; font-weight: bold;">
                       ${escapeHtml(input.actionLabel || "Continue to INVENTOVEN")}
                     </a>
                   </div>`
                : ""
            }
          </div>
        </div>
      `;

      await transporter.sendMail({
        from: `"${fromName.replace(/"/g, "")}" <${fromEmail}>`,
        to: recipientEmail,
        subject: input.subject,
        text: textBody,
        html: htmlBody,
      });

      deliveryStatus = "sent";
    } catch (err) {
      deliveryStatus = "failed";
      errorMessage =
        err instanceof Error ? err.message.slice(0, 300) : "SMTP dispatch failed.";
    }
  }

  await EmailLog.create({
    businessId: input.businessId || undefined,
    userId: input.userId || undefined,
    recipientEmail,
    eventType: input.eventType,
    subject: input.subject,
    planName: input.planName,
    businessName: input.businessName,
    amountLabel: input.amountLabel,
    actionUrl: absoluteActionUrl,
    deliveryStatus,
    errorMessage,
  }).catch(() => {});

  return { status: deliveryStatus, error: errorMessage };
}
