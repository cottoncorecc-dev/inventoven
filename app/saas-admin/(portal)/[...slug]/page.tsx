import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  SaasAdminWorkspace,
  type InitialPaymentRow,
} from "@/components/saas-admin/SaasAdminWorkspace";
import { SAAS_ADMIN_PAGE_REGISTRY } from "@/config/saas-admin-pages";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { formatDateShort } from "@/lib/utils/format";
import { Payment } from "@/models/Payment";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const key = slug.join("/");
  const spec = SAAS_ADMIN_PAGE_REGISTRY[key];
  return {
    title: spec ? `${spec.title} | SaaS Admin` : "SaaS Admin",
  };
}

export default async function SaasAdminSubPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const key = slug.join("/");
  const spec = SAAS_ADMIN_PAGE_REGISTRY[key];
  if (!spec) {
    notFound();
  }

  let initialPayments: InitialPaymentRow[] = [];

  if (key.startsWith("payments") && isDatabaseConfigured()) {
    try {
      await connectDB();
      await ensureBaseCatalogSeeded();
      const filter: Record<string, unknown> = {};
      if (key === "payments/stripe") filter.provider = "stripe";
      if (key === "payments/gopayfast") filter.provider = "gopayfast";
      if (key === "payments/manual") filter.provider = "manual_bank_transfer";
      if (key === "payments/pending") filter.paymentStatus = "pending_approval";
      if (key === "payments/approved") filter.paymentStatus = { $in: ["approved", "paid"] };
      if (key === "payments/rejected") filter.paymentStatus = "rejected";
      if (key === "payments/refunds") filter.paymentStatus = "refunded";

      const docs = await Payment.find(filter)
        .populate("businessId", "name")
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();

      initialPayments = docs.map((p) => {
        const biz = p.businessId as unknown as { name?: string } | null;
        return {
          id: String(p._id),
          reference: p.manualReference || p.providerTransactionId || String(p._id).slice(-8),
          businessName: biz?.name ?? "Business",
          provider: p.provider,
          billingType: p.billingType,
          manualChannel: p.manualChannel || "",
          senderName: p.senderName || "",
          paymentDate: p.paymentDate ? formatDateShort(p.paymentDate) : "",
          paymentCurrency: p.paymentCurrency,
          paymentAmount: p.paymentAmount,
          planName: p.planName,
          paymentStatus: p.paymentStatus,
          hasReceipt: Boolean(p.receiptFilePath),
          createdAt: formatDateShort(p.createdAt),
        };
      });
    } catch {
      initialPayments = [];
    }
  }

  return <SaasAdminWorkspace spec={spec} initialPayments={initialPayments} />;
}
