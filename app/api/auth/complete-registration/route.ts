import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import {
  getSessionFromRequest,
  setSessionCookieOnResponse,
  signSessionToken,
  verifyMutationOrigin,
} from "@/lib/auth/session";
import { provisionBusinessWorkspaceWithTrial } from "@/lib/subscriptions/trial";
import { BusinessMembership } from "@/models/BusinessMembership";
import { User } from "@/models/User";

const completeSchema = z.object({
  businessName: z
    .string()
    .trim()
    .min(2, "Business/company name must be at least 2 characters.")
    .max(140),
  businessType: z.string().trim().max(100).optional(),
  phone: z.string().trim().min(7, "Phone number is required.").max(30),
  country: z.string().trim().max(80).optional(),
  defaultCurrency: z
    .enum(["PKR", "USD", "EUR", "GBP", "AED", "SAR"])
    .optional(),
  address: z.string().trim().max(300).optional(),
  selectedPlanCode: z.string().trim().max(60).optional(),
  purchaseIntent: z.enum(["trial", "buy"]).optional(),
});

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSessionFromRequest(req);
  if (!session || session.systemRole !== "customer") {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = completeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid business details." },
        { status: 400 }
      );
    }

    await connectDB();
    await ensureBaseCatalogSeeded();

    const user = await User.findById(session.userId);
    if (!user || !user.isActive || user.systemRole !== "customer") {
      return NextResponse.json({ error: "Account not eligible." }, { status: 403 });
    }

    const existingMembership = await BusinessMembership.findOne({
      userId: user._id,
      status: "active",
    });

    if (existingMembership) {
      return NextResponse.json({
        message: "Business workspace already configured.",
        redirectTo: "/app/dashboard",
      });
    }

    if (parsed.data.phone && !user.phone) {
      user.phone = parsed.data.phone;
      await user.save();
    }

    const isDirectBuy = parsed.data.purchaseIntent === "buy";
    const selectedPlanCode = parsed.data.selectedPlanCode || "monthly_5000";

    const { business, eligibleForFreeTrial, selectedPlan } =
      await provisionBusinessWorkspaceWithTrial({
        userId: user._id,
        email: user.email,
        businessName: parsed.data.businessName,
        businessType: parsed.data.businessType,
        phone: parsed.data.phone,
        country: parsed.data.country,
        defaultCurrency: parsed.data.defaultCurrency,
        address: parsed.data.address,
        selectedPlanCode,
        skipTrialActivation: isDirectBuy,
      });

    const token = await signSessionToken(
      {
        userId: String(user._id),
        email: user.email,
        fullName: user.fullName,
        systemRole: "customer",
        activeBusinessId: String(business._id),
        businessRole: "owner",
      },
      true
    );

    const checkoutParams = new URLSearchParams({
      plan: selectedPlan?.code || selectedPlanCode,
      currency: parsed.data.defaultCurrency || "PKR",
    });

    const res = NextResponse.json({
      message: isDirectBuy
        ? "Business workspace created. Redirecting to checkout."
        : eligibleForFreeTrial
        ? "Business workspace created and 7-day free trial activated."
        : "Business workspace created.",
      redirectTo: isDirectBuy
        ? `/checkout?${checkoutParams.toString()}`
        : "/app/dashboard",
    });
    setSessionCookieOnResponse(res, token, true, req);
    return res;
  } catch {
    return NextResponse.json(
      { error: "Unable to complete business registration." },
      { status: 500 }
    );
  }
}
