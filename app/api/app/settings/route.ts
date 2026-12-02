import { NextRequest, NextResponse } from "next/server";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { hasApiPermission, logBusinessActivity } from "@/lib/services/rbac";
import { Business } from "@/models/Business";
import { User } from "@/models/User";

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, undefined, { allowExpired: true });
  if (auth.error) return auth.error;
  const { ctx } = auth;

  return NextResponse.json({
    business: {
      id: String(ctx.business._id),
      name: ctx.business.name,
      email: ctx.business.email,
      phone: ctx.business.phone ?? "",
      address: ctx.business.address ?? "",
      city: ctx.business.city ?? "",
      country: ctx.business.country ?? "Pakistan",
      defaultCurrency: ctx.business.defaultCurrency,
      invoicePrefix: ctx.business.invoicePrefix,
      invoiceFooter: ctx.business.invoiceFooter ?? "",
      logoUrl: ctx.business.logoUrl ?? "",
      registrationNumber: ctx.business.registrationNumber ?? "",
      taxNumber: ctx.business.taxNumber ?? "",
      timezone: ctx.business.timezone ?? "Asia/Karachi",
      allowNegativeStock: ctx.business.allowNegativeStock,
      allowFifoOverride: ctx.business.allowFifoOverride,
      requireOrderVerification: ctx.business.requireOrderVerification,
      termsAndConditions: ctx.business.termsAndConditions ?? "",
      orderVerificationTerms: ctx.business.orderVerificationTerms ?? "",
      emailNotifications: ctx.business.emailNotifications,
    },
    account: {
      id: String(ctx.user._id),
      fullName: ctx.user.fullName,
      email: ctx.user.email,
      phone: ctx.user.phone ?? "",
      authProvider: ctx.user.authProvider,
      lastLoginAt: ctx.user.lastLoginAt ?? null,
      role: ctx.membership.role,
    },
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, undefined, { allowExpired: true });
  if (auth.error) return auth.error;
  const { ctx } = auth;

  try {
    const body = await req.json();
    const section = String(body.section || "business");

    if (section === "account") {
      const user = await User.findById(ctx.user._id);
      if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });

      if (body.fullName !== undefined) {
        const trimmedName = String(body.fullName).trim();
        if (trimmedName.length < 2 || trimmedName.length > 120) {
          return NextResponse.json(
            { error: "Full name must be between 2 and 120 characters." },
            { status: 400 }
          );
        }
        user.fullName = trimmedName;
      }
      if (body.phone !== undefined) user.phone = String(body.phone).trim() || undefined;

      if (body.newPassword) {
        const newPw = String(body.newPassword);
        if (newPw.length < 8 || newPw.length > 128) {
          return NextResponse.json(
            { error: "New password must be between 8 and 128 characters." },
            { status: 400 }
          );
        }
        if (user.passwordHash) {
          const curPw = String(body.currentPassword || "");
          const valid = await verifyPassword(curPw, user.passwordHash);
          if (!valid) {
            return NextResponse.json(
              { error: "Current password is incorrect." },
              { status: 400 }
            );
          }
        }
        user.passwordHash = await hashPassword(newPw);
      }

      await user.save();
      await logBusinessActivity({
        businessId: ctx.business._id,
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
        action: "account.updated",
        resourceType: "User",
        resourceId: String(user._id),
      });

      return NextResponse.json({ message: "Account settings saved." });
    }

    if (!hasApiPermission(ctx, "settings.manage")) {
      return NextResponse.json(
        { error: "Only owners/permitted admins can update business settings." },
        { status: 403 }
      );
    }

    const business = await Business.findById(ctx.business._id);
    if (!business) {
      return NextResponse.json({ error: "Business not found." }, { status: 404 });
    }

    if (body.name !== undefined) {
      const trimmedBizName = String(body.name).trim();
      if (trimmedBizName.length < 2 || trimmedBizName.length > 160) {
        return NextResponse.json(
          { error: "Business name must be between 2 and 160 characters." },
          { status: 400 }
        );
      }
      business.name = trimmedBizName;
    }
    if (body.email) business.email = String(body.email).trim().toLowerCase();
    if (body.phone !== undefined) business.phone = String(body.phone).trim();
    if (body.address !== undefined) business.address = String(body.address).trim();
    if (body.city !== undefined) business.city = String(body.city).trim();
    if (body.country !== undefined) business.country = String(body.country).trim();
    if (
      body.defaultCurrency &&
      ["PKR", "USD", "EUR", "GBP", "SAR", "AED"].includes(body.defaultCurrency)
    ) {
      business.defaultCurrency = body.defaultCurrency;
    }
    if (body.invoicePrefix) {
      business.invoicePrefix = String(body.invoicePrefix).trim().toUpperCase().slice(0, 12);
    }
    if (body.invoiceFooter !== undefined)
      business.invoiceFooter = String(body.invoiceFooter).trim();
    if (body.logoUrl !== undefined) business.logoUrl = String(body.logoUrl).trim();
    if (body.registrationNumber !== undefined)
      business.registrationNumber = String(body.registrationNumber).trim();
    if (body.taxNumber !== undefined) business.taxNumber = String(body.taxNumber).trim();
    if (body.timezone !== undefined) business.timezone = String(body.timezone).trim();
    if (typeof body.allowNegativeStock === "boolean")
      business.allowNegativeStock = body.allowNegativeStock;
    if (typeof body.allowFifoOverride === "boolean")
      business.allowFifoOverride = body.allowFifoOverride;
    if (typeof body.requireOrderVerification === "boolean")
      business.requireOrderVerification = body.requireOrderVerification;
    if (body.termsAndConditions !== undefined)
      business.termsAndConditions = String(body.termsAndConditions).trim();
    if (body.orderVerificationTerms !== undefined)
      business.orderVerificationTerms = String(body.orderVerificationTerms).trim();
    if (typeof body.emailNotifications === "boolean")
      business.emailNotifications = body.emailNotifications;

    await business.save();

    await logBusinessActivity({
      businessId: ctx.business._id,
      actorUserId: ctx.user._id,
      actorEmail: ctx.user.email,
      action: `settings.${section}_updated`,
      resourceType: "Business",
      resourceId: String(business._id),
    });

    return NextResponse.json({ message: "Business settings saved." });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings." },
      { status: 400 }
    );
  }
}
