import { NextRequest, NextResponse } from "next/server";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { escapeRegex } from "@/lib/utils/format";
import { ActivityLog } from "@/models/ActivityLog";
import { FinancialTransaction } from "@/models/FinancialTransaction";
import { StockMovement } from "@/models/StockMovement";

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "accounts.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const kind = req.nextUrl.searchParams.get("kind") || "user";
  const q = req.nextUrl.searchParams.get("q")?.trim();

  if (kind === "transactions") {
    const [finTxs, stockMoves] = await Promise.all([
      FinancialTransaction.find({ businessId: bId })
        .sort({ transactionDate: -1, createdAt: -1 })
        .limit(150)
        .lean(),
      StockMovement.find({ businessId: bId })
        .sort({ createdAt: -1 })
        .limit(150)
        .populate("productId", "name sku")
        .lean(),
    ]);

    const combined = [
      ...finTxs.map((t) => ({
        id: String(t._id),
        category: "Financial",
        reference: t.transactionNumber,
        action: t.entryType,
        description: t.description,
        amountOrQty: `${t.direction.toUpperCase()} ${t.amount}`,
        actor: t.createdByName || "System",
        timestamp: t.transactionDate || t.createdAt,
      })),
      ...stockMoves.map((m) => {
        const prod = m.productId as unknown as { name?: string; sku?: string } | null;
        return {
          id: String(m._id),
          category: "Inventory",
          reference: m.referenceNumber || m.batchNumber || "STOCK",
          action: m.movementType,
          description: `${prod?.name ?? "Product"} — ${m.reason}`,
          amountOrQty: `${m.direction.toUpperCase()} ${m.quantity}`,
          actor: m.performedByName || "System",
          timestamp: m.createdAt,
        };
      }),
    ]
      .filter((r) =>
        q
          ? r.reference.toLowerCase().includes(q.toLowerCase()) ||
            r.description.toLowerCase().includes(q.toLowerCase()) ||
            (r.actor ?? "").toLowerCase().includes(q.toLowerCase())
          : true
      )
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );

    return NextResponse.json({ kind, entries: combined });
  }

  const filter: Record<string, unknown> = {
    scope: "business",
    businessId: bId,
  };
  if (q) {
    const safeQ = escapeRegex(q);
    filter.$or = [
      { actorEmail: { $regex: safeQ, $options: "i" } },
      { action: { $regex: safeQ, $options: "i" } },
      { resourceType: { $regex: safeQ, $options: "i" } },
    ];
  }

  const logs = await ActivityLog.find(filter)
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();

  return NextResponse.json({
    kind: "user",
    entries: logs.map((l) => ({
      id: String(l._id),
      timestamp: l.createdAt,
      actorEmail: l.actorEmail,
      action: l.action,
      resourceType: l.resourceType,
      resourceId: l.resourceId ?? "—",
      details: l.details ?? {},
    })),
  });
}
