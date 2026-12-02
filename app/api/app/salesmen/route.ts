import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { hasApiPermission, logBusinessActivity } from "@/lib/services/rbac";
import { roundMoney } from "@/lib/services/transactions";
import { BusinessMembership } from "@/models/BusinessMembership";
import { CustomerPayment } from "@/models/CustomerPayment";
import { SalesInvoice } from "@/models/SalesInvoice";
import { SalesOrder } from "@/models/SalesOrder";
import { SalesmanHandover } from "@/models/SalesmanHandover";

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "sales.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const membershipFilter: Record<string, unknown> = {
    businessId: bId,
    status: "active",
  };
  if (ctx.membership.role === "salesman") {
    membershipFilter.userId = ctx.user._id;
  }

  const [memberships, orders, invoices, payments, handovers] = await Promise.all([
    BusinessMembership.find(membershipFilter)
      .populate("userId", "fullName email phone isActive lastLoginAt")
      .lean(),
    SalesOrder.find({ businessId: bId }).lean(),
    SalesInvoice.find({ businessId: bId }).lean(),
    CustomerPayment.find({ businessId: bId }).lean(),
    SalesmanHandover.find({ businessId: bId }).lean(),
  ]);

  const rows = memberships
    .filter((m) => m.role === "salesman" || m.role === "manager" || m.role === "owner")
    .map((m) => {
      const u = m.userId as unknown as {
        _id?: unknown;
        fullName?: string;
        email?: string;
        phone?: string;
        isActive?: boolean;
        lastLoginAt?: Date;
      } | null;
      const uid = u?._id ? String(u._id) : String(m.userId);

      const userOrders = orders.filter((o) => String(o.salesmanId || "") === uid);
      const userInvoices = invoices.filter((i) => String(i.salesmanId || "") === uid);
      const userPayments = payments.filter((p) => String(p.salesmanId || "") === uid);
      const userHandovers = handovers.filter((h) => String(h.salesmanId || "") === uid);

      const totalSales = roundMoney(
        userInvoices.reduce((s, i) => s + i.grandTotal, 0)
      );
      const completedSales = roundMoney(
        userOrders
          .filter((o) => o.status === "completed" || o.status === "dispatched")
          .reduce((s, o) => s + o.grandTotal, 0)
      );
      const pendingOrdersCount = userOrders.filter(
        (o) => o.status === "draft" || o.status === "pending_approval" || o.status === "confirmed"
      ).length;
      const collectedPayments = roundMoney(
        userPayments.reduce((s, p) => s + p.amount, 0)
      );
      const outstandingAmounts = roundMoney(
        userInvoices.reduce((s, i) => s + i.outstandingAmount, 0)
      );
      const handedOverApproved = roundMoney(
        userHandovers
          .filter((h) => h.status === "approved")
          .reduce((s, h) => s + h.amount, 0)
      );

      return {
        membershipId: String(m._id),
        userId: uid,
        fullName: u?.fullName ?? "Member",
        email: u?.email ?? "",
        phone: u?.phone ?? "",
        role: m.role,
        maxDiscountPercent: m.role === "owner" ? 100 : m.maxDiscountPercent ?? 10,
        salesTarget: m.salesTarget ?? 0,
        totalOrders: userOrders.length,
        pendingOrdersCount,
        totalSales,
        completedSales,
        collectedPayments,
        outstandingAmounts,
        handedOverApproved,
        cashInHandEstimate: roundMoney(
          Math.max(0, collectedPayments - handedOverApproved)
        ),
        targetAchievementPct:
          (m.salesTarget ?? 0) > 0
            ? Math.round((totalSales / (m.salesTarget ?? 1)) * 100)
            : 0,
      };
    });

  return NextResponse.json({ salesmen: rows });
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "users.manage");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  if (!hasApiPermission(ctx, "users.manage")) {
    return NextResponse.json({ error: "Permission denied." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const membershipId = String(body.membershipId || "").trim();
    if (!membershipId || !mongoose.Types.ObjectId.isValid(membershipId)) {
      return NextResponse.json({ error: "Valid membershipId is required." }, { status: 400 });
    }

    const membership = await BusinessMembership.findOne({
      _id: membershipId,
      businessId: bId,
    });
    if (!membership) {
      return NextResponse.json({ error: "Team member not found." }, { status: 404 });
    }

    if (body.maxDiscountPercent !== undefined) {
      const val = Number(body.maxDiscountPercent);
      if (!Number.isFinite(val)) {
        return NextResponse.json({ error: "Invalid max discount percent." }, { status: 400 });
      }
      membership.maxDiscountPercent = Math.max(0, Math.min(100, val));
    }
    if (body.salesTarget !== undefined) {
      const val = Number(body.salesTarget);
      if (!Number.isFinite(val)) {
        return NextResponse.json({ error: "Invalid sales target." }, { status: 400 });
      }
      membership.salesTarget = Math.max(0, val);
    }

    await membership.save();

    await logBusinessActivity({
      businessId: bId,
      actorUserId: ctx.user._id,
      actorEmail: ctx.user.email,
      action: "salesman.policy_updated",
      resourceType: "BusinessMembership",
      resourceId: String(membership._id),
      details: {
        maxDiscountPercent: membership.maxDiscountPercent,
        salesTarget: membership.salesTarget,
      },
    });

    return NextResponse.json({ message: "Salesman settings updated." });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed." },
      { status: 400 }
    );
  }
}
