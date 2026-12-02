"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiCheck,
  FiDownload,
  FiEdit2,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiSearch,
  FiShield,
} from "react-icons/fi";
import Link from "next/link";
import { ManualPaymentActions } from "@/components/saas-admin/ManualPaymentActions";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useToast } from "@/components/ui/ToastProvider";
import { downloadCsvInBrowser } from "@/lib/utils/csv";
import { formatDateShort, formatDateTime } from "@/lib/utils/format";
import type { PortalPageSpec } from "@/types";

export interface InitialPaymentRow {
  id: string;
  reference: string;
  businessName: string;
  provider: string;
  billingType?: string;
  manualChannel?: string;
  senderName?: string;
  paymentDate?: string;
  paymentCurrency: string;
  paymentAmount: number;
  planName: string;
  paymentStatus: string;
  hasReceipt: boolean;
  createdAt: string;
}

interface BusinessRow {
  id: string;
  name: string;
  slug: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  defaultCurrency: string;
  status: "active" | "suspended";
  ownerName: string;
  ownerEmail: string;
  subscriptionId: string | null;
  subscriptionStatus: string;
  planCode: string;
  trialStartAt: string | null;
  trialEndAt: string | null;
  currentPeriodEnd: string | null;
  activeUsers: number;
  activeProducts: number;
  createdAt: string;
}

interface PlanRow {
  _id?: string;
  code: string;
  name: string;
  billingType: "monthly" | "yearly" | "lifetime";
  basePrice: number;
  discountPercent?: number;
  discountLabel?: string;
  description: string;
  features: string[];
  limits?: {
    businesses?: string;
    users?: string;
    products?: string;
    branches?: string;
    dataIsolation?: string;
    maxUsers?: number | null;
    maxProducts?: number | null;
    maxBranches?: number | null;
  };
  sortOrder?: number;
  isActive: boolean;
}

interface CurrencyRow {
  code: "PKR" | "USD" | "EUR" | "GBP" | "SAR" | "AED";
  name: string;
  symbol: string;
  exchangeRateFromPKR: number;
  isDefault: boolean;
  isActive: boolean;
  supportedProviders: string[];
}

interface TrialRow {
  id: string;
  businessId: string;
  businessName: string;
  ownerEmail: string;
  trialStartAt: string | null;
  trialEndAt: string | null;
  status: string;
  computedState: string;
}

interface InquiryRow {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "new" | "reviewed" | "resolved";
  createdAt: string;
}

interface ReportData {
  summary: {
    totalRevenuePKR: number;
    mrrPKR: number;
    totalBusinesses: number;
    activeBusinesses: number;
    suspendedBusinesses: number;
    activeTrials: number;
    activeMonthly: number;
    lifetimeCount: number;
    expiredCount: number;
    trialConversionRate: number;
    totalPayments: number;
    approvedPayments: number;
    pendingPayments: number;
    rejectedPayments: number;
    failedPayments: number;
  };
  monthlyRevenueSeries: { month: string; amountPKR: number }[];
  revenueByPlan: { planCode: string; count: number; amountPKR: number }[];
  paymentsByProvider: { provider: string; count: number; amountPKR: number }[];
}

export function SaasAdminWorkspace({
  spec,
  initialPayments = [],
}: {
  spec: PortalPageSpec;
  initialPayments?: InitialPaymentRow[];
}) {
  const { addToast } = useToast();
  const slug = spec.slug;
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Domain states
  const [businesses, setBusinesses] = useState<BusinessRow[]>([]);
  const [selectedBiz, setSelectedBiz] = useState<BusinessRow | null>(null);
  const [subEditForm, setSubEditForm] = useState({
    status: "Trial",
    planCode: "",
    extendDays: "7",
  });

  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [editingPlan, setEditingPlan] = useState<PlanRow | null>(null);
  const [planForm, setPlanForm] = useState({
    code: "",
    name: "",
    billingType: "lifetime" as "monthly" | "yearly" | "lifetime",
    basePrice: "70000",
    discountPercent: "0",
    discountLabel: "",
    description: "",
    featuresText: "",
    usersLabel: "Up to 5 users",
    productsLabel: "Unlimited products",
    branchesLabel: "Up to 2 branches",
    maxUsers: "",
    maxProducts: "",
    maxBranches: "",
    sortOrder: "1",
    isActive: true,
  });
  const [paymentProviderFilter, setPaymentProviderFilter] = useState("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");

  const [currencies, setCurrencies] = useState<CurrencyRow[]>([]);
  const [rateEdits, setRateEdits] = useState<
    Record<string, { rate: string; isActive: boolean }>
  >({});

  const [trials, setTrials] = useState<TrialRow[]>([]);
  const [trialSettings, setTrialSettings] = useState({
    trialDurationDays: 7,
    autoActivateOnRegistration: true,
    preventRepeatTrials: true,
  });

  const [websiteSections, setWebsiteSections] = useState<Record<string, Record<string, unknown>>>({});
  const [faqs, setFaqs] = useState<{ q: string; a: string }[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRow[]>([]);

  const [admins, setAdmins] = useState<
    {
      id: string;
      fullName: string;
      email: string;
      roleId: string;
      roleName: string;
      isActive: boolean;
      lastLoginAt: string | null;
    }[]
  >([]);
  const [adminRoles, setAdminRoles] = useState<
    {
      id: string;
      name: string;
      slug: string;
      description: string;
      permissions: string[];
      isSystem: boolean;
    }[]
  >([]);
  const [activityLogs, setActivityLogs] = useState<
    {
      id: string;
      actorEmail: string;
      action: string;
      resourceType: string;
      resourceId: string;
      createdAt: string;
    }[]
  >([]);
  const [newAdminForm, setNewAdminForm] = useState({
    fullName: "",
    email: "",
    password: "",
    adminRoleId: "",
  });

  const [settingsMap, setSettingsMap] = useState<Record<string, Record<string, unknown>>>({});
  const [integrations, setIntegrations] = useState({
    stripeConfigured: false,
    gopayfastConfigured: false,
    cloudinaryConfigured: false,
    googleOauthConfigured: false,
  });
  const [notifications, setNotifications] = useState<
    {
      id: string;
      businessName: string;
      title: string;
      message: string;
      type: string;
      createdAt: string;
    }[]
  >([]);
  const [emailLogs, setEmailLogs] = useState<
    {
      id: string;
      recipientEmail: string;
      eventType: string;
      subject: string;
      planName: string;
      businessName: string;
      amountLabel: string;
      deliveryStatus: string;
      errorMessage: string;
      createdAt: string;
    }[]
  >([]);

  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [reportFrom, setReportFrom] = useState("");
  const [reportTo, setReportTo] = useState("");

  const section = useMemo(() => {
    if (slug.startsWith("customers") || slug.startsWith("businesses")) return "businesses";
    if (slug.startsWith("subscriptions")) return "subscriptions";
    if (slug.startsWith("plans")) return "plans";
    if (slug.startsWith("payments")) return "payments";
    if (slug.startsWith("trials")) return "trials";
    if (slug.startsWith("website")) return "website";
    if (slug.startsWith("currencies")) return "currencies";
    if (slug.startsWith("notifications")) return "notifications";
    if (slug.startsWith("reports") || slug.startsWith("dashboard/")) return "reports";
    if (slug.startsWith("admins")) return "admins";
    if (slug.startsWith("settings")) return "settings";
    return "businesses";
  }, [slug]);

  const loadSectionData = useCallback(async () => {
    setLoading(true);
    try {
      if (section === "businesses" || section === "subscriptions") {
        const [bRes, pRes] = await Promise.all([
          fetch("/api/saas-admin/businesses"),
          fetch("/api/saas-admin/plans"),
        ]);
        if (bRes.ok) {
          const j = await bRes.json();
          setBusinesses(j.businesses || []);
        }
        if (pRes.ok) {
          const j = await pRes.json();
          setPlans(j.plans || []);
        }
      } else if (section === "plans") {
        const [pRes, cRes] = await Promise.all([
          fetch("/api/saas-admin/plans"),
          fetch("/api/saas-admin/currencies"),
        ]);
        if (pRes.ok) {
          const pj = await pRes.json();
          setPlans(pj.plans || []);
        }
        if (cRes.ok) {
          const cj = await cRes.json();
          setCurrencies(cj.currencies || []);
        }
      } else if (section === "trials") {
        const res = await fetch("/api/saas-admin/trials");
        if (res.ok) {
          const j = await res.json();
          setTrials(j.trials || []);
          if (j.trialSettings) setTrialSettings(j.trialSettings);
        }
      } else if (section === "website") {
        const res = await fetch("/api/saas-admin/website");
        if (res.ok) {
          const j = await res.json();
          setWebsiteSections(j.sections || {});
          setFaqs(Array.isArray(j.sections?.faqs) ? j.sections.faqs : []);
          setInquiries(j.inquiries || []);
        }
      } else if (section === "currencies") {
        const res = await fetch("/api/saas-admin/currencies");
        if (res.ok) {
          const j = await res.json();
          const list: CurrencyRow[] = j.currencies || [];
          setCurrencies(list);
          const nextEdits: Record<string, { rate: string; isActive: boolean }> = {};
          for (const c of list) {
            nextEdits[c.code] = {
              rate: String(c.exchangeRateFromPKR),
              isActive: c.isActive,
            };
          }
          setRateEdits(nextEdits);
        }
      } else if (section === "admins") {
        const res = await fetch("/api/saas-admin/admins");
        if (res.ok) {
          const j = await res.json();
          setAdmins(j.admins || []);
          setAdminRoles(j.roles || []);
          setActivityLogs(j.activityLogs || []);
        }
      } else if (section === "settings" || section === "notifications") {
        const res = await fetch("/api/saas-admin/settings");
        if (res.ok) {
          const j = await res.json();
          setSettingsMap(j.settings || {});
          if (j.integrations) setIntegrations(j.integrations);
          setNotifications(j.notifications || []);
          setEmailLogs(j.emailLogs || []);
        }
      } else if (section === "reports") {
        const qs = new URLSearchParams();
        if (reportFrom) qs.set("from", reportFrom);
        if (reportTo) qs.set("to", reportTo);
        const res = await fetch(`/api/saas-admin/reports?${qs.toString()}`);
        if (res.ok) {
          setReportData(await res.json());
        }
      }
    } finally {
      setLoading(false);
    }
  }, [section, reportFrom, reportTo]);

  useEffect(() => {
    void loadSectionData();
  }, [loadSectionData]);

  // Business / Subscription Actions
  async function handleBusinessStatus(businessId: string, action: "suspend" | "reactivate") {
    setSaving(true);
    try {
      const res = await fetch("/api/saas-admin/businesses", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({ businessId, action }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Action Failed", message: json.error });
      } else {
        addToast({ type: "success", title: json.message });
        await loadSectionData();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveBusinessSubscription(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBiz) return;
    setSaving(true);
    try {
      const res = await fetch("/api/saas-admin/businesses", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({
          businessId: selectedBiz.id,
          action: "update_subscription",
          status: subEditForm.status,
          planCode: subEditForm.planCode || undefined,
          extendDays: Number(subEditForm.extendDays) > 0 ? Number(subEditForm.extendDays) : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Update Failed", message: json.error });
      } else {
        addToast({ type: "success", title: json.message });
        setSelectedBiz(null);
        await loadSectionData();
      }
    } finally {
      setSaving(false);
    }
  }

  // Plans CRUD
  function startEditPlan(p: PlanRow) {
    setEditingPlan(p);
    setPlanForm({
      code: p.code,
      name: p.name,
      billingType: p.billingType,
      basePrice: String(p.basePrice),
      discountPercent: String(p.discountPercent ?? 0),
      discountLabel: p.discountLabel ?? "",
      description: p.description,
      featuresText: (p.features || []).join("\n"),
      usersLabel: p.limits?.users || "Up to 5 users",
      productsLabel: p.limits?.products || "Unlimited products",
      branchesLabel: p.limits?.branches || "Up to 2 branches",
      maxUsers: p.limits?.maxUsers !== null && p.limits?.maxUsers !== undefined ? String(p.limits.maxUsers) : "",
      maxProducts:
        p.limits?.maxProducts !== null && p.limits?.maxProducts !== undefined
          ? String(p.limits.maxProducts)
          : "",
      maxBranches:
        p.limits?.maxBranches !== null && p.limits?.maxBranches !== undefined
          ? String(p.limits.maxBranches)
          : "",
      sortOrder: String(p.sortOrder ?? 1),
      isActive: p.isActive,
    });
  }

  async function handleSavePlan(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/saas-admin/plans", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({
          code: planForm.code,
          name: planForm.name,
          billingType: planForm.billingType,
          basePrice: Number(planForm.basePrice),
          discountPercent: Number(planForm.discountPercent || 0),
          discountLabel: planForm.discountLabel.trim(),
          description: planForm.description,
          features: planForm.featuresText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          limits: {
            businesses: "1 business",
            users: planForm.usersLabel,
            products: planForm.productsLabel,
            branches: planForm.branchesLabel,
            dataIsolation: "Dedicated tenant scope",
            maxUsers: planForm.maxUsers ? Number(planForm.maxUsers) : null,
            maxProducts: planForm.maxProducts ? Number(planForm.maxProducts) : null,
            maxBranches: planForm.maxBranches ? Number(planForm.maxBranches) : null,
          },
          sortOrder: Number(planForm.sortOrder || 1),
          isActive: planForm.isActive,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Save Failed", message: json.error });
      } else {
        addToast({ type: "success", title: json.message });
        setEditingPlan(null);
        await loadSectionData();
      }
    } finally {
      setSaving(false);
    }
  }

  // Currency save
  async function handleSaveCurrency(code: CurrencyRow["code"]) {
    const edit = rateEdits[code];
    if (!edit) return;
    setSaving(true);
    try {
      const res = await fetch("/api/saas-admin/currencies", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({
          code,
          exchangeRateFromPKR: Number(edit.rate),
          isActive: edit.isActive,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Save Failed", message: json.error });
      } else {
        addToast({ type: "success", title: `${code} updated` });
        await loadSectionData();
      }
    } finally {
      setSaving(false);
    }
  }

  // Trial actions
  async function handleSaveTrialSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/saas-admin/trials", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({ mode: "settings", ...trialSettings }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Failed", message: json.error });
      } else {
        addToast({ type: "success", title: json.message });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleExtendTrial(subscriptionId: string, days: number) {
    setSaving(true);
    try {
      const res = await fetch("/api/saas-admin/trials", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({ mode: "extend_trial", subscriptionId, extendDays: days }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Failed", message: json.error });
      } else {
        addToast({ type: "success", title: json.message });
        await loadSectionData();
      }
    } finally {
      setSaving(false);
    }
  }

  // Website CMS actions
  async function saveWebsiteSection(
    sectionKey: "home" | "features" | "about" | "contact" | "pricing" | "faqs",
    value: unknown
  ) {
    setSaving(true);
    try {
      const res = await fetch("/api/saas-admin/website", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({ action: "save_section", section: sectionKey, value }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Publish Failed", message: json.error });
      } else {
        addToast({ type: "success", title: json.message });
        await loadSectionData();
      }
    } finally {
      setSaving(false);
    }
  }

  async function updateInquiryStatus(inquiryId: string, status: "new" | "reviewed" | "resolved") {
    const res = await fetch("/api/saas-admin/website", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "INVENTOVEN",
      },
      body: JSON.stringify({ action: "update_inquiry", inquiryId, status }),
    });
    const json = await res.json();
    if (res.ok) {
      addToast({ type: "success", title: json.message });
      await loadSectionData();
    }
  }

  // Admins actions
  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/saas-admin/admins", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify(newAdminForm),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Create Failed", message: json.error });
      } else {
        addToast({ type: "success", title: json.message });
        setNewAdminForm({ fullName: "", email: "", password: "", adminRoleId: "" });
        await loadSectionData();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleAdmin(userId: string, nextActive: boolean) {
    const res = await fetch("/api/saas-admin/admins", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "INVENTOVEN",
      },
      body: JSON.stringify({ action: "toggle_admin", userId, isActive: nextActive }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Update Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      await loadSectionData();
    }
  }

  // System settings save
  async function saveSettingGroup(key: string) {
    setSaving(true);
    try {
      const res = await fetch("/api/saas-admin/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({ key, value: settingsMap[key] || {} }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Save Failed", message: json.error });
      } else {
        addToast({ type: "success", title: json.message });
      }
    } finally {
      setSaving(false);
    }
  }

  // Filtered rows helpers
  const filteredBusinesses = useMemo(() => {
    let list = businesses;
    if (slug === "customers/active") list = list.filter((b) => b.status === "active");
    if (slug === "customers/suspended") list = list.filter((b) => b.status === "suspended");
    if (slug === "subscriptions/active") list = list.filter((b) => b.subscriptionStatus === "Active");
    if (slug === "subscriptions/trials") list = list.filter((b) => b.subscriptionStatus === "Trial");
    if (slug === "subscriptions/expired") list = list.filter((b) => b.subscriptionStatus === "Expired");
    if (slug === "subscriptions/cancelled") list = list.filter((b) => b.subscriptionStatus === "Cancelled");
    if (slug === "subscriptions/lifetime") list = list.filter((b) => b.subscriptionStatus === "Lifetime");

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.email.toLowerCase().includes(q) ||
          b.ownerEmail.toLowerCase().includes(q) ||
          b.planCode.toLowerCase().includes(q)
      );
    }
    return list;
  }, [businesses, slug, search]);

  const filteredPayments = useMemo(() => {
    let list = initialPayments;
    if (paymentProviderFilter !== "all") {
      list = list.filter((p) => p.provider === paymentProviderFilter);
    }
    if (paymentStatusFilter !== "all") {
      list = list.filter((p) => p.paymentStatus === paymentStatusFilter);
    }
    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter(
      (p) =>
        p.reference.toLowerCase().includes(q) ||
        p.businessName.toLowerCase().includes(q) ||
        p.planName.toLowerCase().includes(q) ||
        p.provider.toLowerCase().includes(q) ||
        (p.senderName || "").toLowerCase().includes(q)
    );
  }, [initialPayments, search, paymentProviderFilter, paymentStatusFilter]);

  const filteredTrials = useMemo(() => {
    let list = trials;
    if (slug === "trials/active") list = list.filter((t) => t.computedState === "Active Trial");
    if (slug === "trials/expired") list = list.filter((t) => t.computedState === "Expired");
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (t) =>
          t.businessName.toLowerCase().includes(q) ||
          t.ownerEmail.toLowerCase().includes(q)
      );
    }
    return list;
  }, [trials, slug, search]);

  const websiteKey: "home" | "features" | "about" | "contact" | "pricing" =
    slug === "website/features"
      ? "features"
      : slug === "website/about"
      ? "about"
      : slug === "website/contact"
      ? "contact"
      : slug === "website/pricing"
      ? "pricing"
      : "home";

  const activeWebsiteObj = websiteSections[websiteKey] || {};

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Breadcrumbs items={spec.breadcrumbs} />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F294A]">
              {spec.title}
            </h1>
            <p className="mt-1 text-sm text-slate-600">{spec.description}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadSectionData()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <FiRefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh Data</span>
          </button>
        </div>
      </div>

      {/* 1. BUSINESSES & SUBSCRIPTIONS */}
      {(section === "businesses" || section === "subscriptions") && (
        <div className="space-y-4">
          {selectedBiz ? (
            <form
              onSubmit={handleSaveBusinessSubscription}
              className="rounded-xl border border-blue-200 bg-white p-5 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b pb-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#0F294A]">
                    Manage Workspace &amp; Subscription — {selectedBiz.name}
                  </h2>
                  <p className="text-slate-500">
                    Owner: {selectedBiz.ownerName} ({selectedBiz.ownerEmail}) · Users:{" "}
                    {selectedBiz.activeUsers} · Products: {selectedBiz.activeProducts}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBiz(null)}
                  className="text-slate-500 hover:text-slate-900 font-semibold"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Subscription Status
                  </label>
                  <select
                    value={subEditForm.status}
                    onChange={(e) => setSubEditForm({ ...subEditForm, status: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="Trial">Trial</option>
                    <option value="Active">Active</option>
                    <option value="Lifetime">Lifetime</option>
                    <option value="Expired">Expired</option>
                    <option value="Cancelled">Cancelled</option>
                    <option value="Pending Payment">Pending Payment</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Plan Code</label>
                  <select
                    value={subEditForm.planCode}
                    onChange={(e) => setSubEditForm({ ...subEditForm, planCode: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="">Trial / None</option>
                    {plans.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name} (PKR {p.basePrice.toLocaleString()})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Extend Access (Days, optional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="365"
                    value={subEditForm.extendDays}
                    onChange={(e) => setSubEditForm({ ...subEditForm, extendDays: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white hover:bg-[#1E3A5F]"
                >
                  <FiSave className="h-3.5 w-3.5" />
                  <span>Save Subscription Update</span>
                </button>
              </div>
            </form>
          ) : null}

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <div className="relative w-full sm:max-w-xs">
                  <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Search business, owner, or plan"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search business, owner, or plan..."
                    className="h-9 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-xs focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                {search ? (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Reset
                  </button>
                ) : null}
              </div>
              <span className="font-mono text-xs text-slate-500">
                Showing {filteredBusinesses.length} of {businesses.length} record(s)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-semibold">
                  <tr>
                    <th className="px-4 py-3">Business</th>
                    <th className="px-4 py-3">Owner</th>
                    <th className="px-4 py-3">Plan / Sub</th>
                    <th className="px-4 py-3">Usage</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredBusinesses.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{b.name}</p>
                        <p className="text-[11px] text-slate-500 font-mono">{b.slug}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{b.ownerName}</p>
                        <p className="text-[11px] text-slate-500">{b.ownerEmail}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{b.subscriptionStatus}</p>
                        <p className="text-[11px] text-slate-500">{b.planCode}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600">
                        {b.activeUsers}u / {b.activeProducts}p
                      </td>
                      <td className="px-4 py-3 uppercase font-semibold">{b.status}</td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedBiz(b);
                            setSubEditForm({
                              status: b.subscriptionStatus,
                              planCode: b.planCode === "7-Day Free Trial" ? "" : b.planCode,
                              extendDays: "0",
                            });
                          }}
                          className="rounded border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Manage
                        </button>
                        {b.status === "active" ? (
                          <button
                            type="button"
                            onClick={() => void handleBusinessStatus(b.id, "suspend")}
                            className="rounded bg-red-700 px-2.5 py-1 font-semibold text-white hover:bg-red-800"
                          >
                            Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleBusinessStatus(b.id, "reactivate")}
                            className="rounded bg-green-700 px-2.5 py-1 font-semibold text-white hover:bg-green-800"
                          >
                            Reactivate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredBusinesses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        No businesses found.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. PLANS & PRICING */}
      {section === "plans" && (
        <div className="space-y-6">
          {slug === "plans/currency-pricing" ? (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b px-5 py-4">
                <h2 className="font-display text-base font-bold text-[#0F294A]">
                  Plan Currency Conversion Matrix
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600 font-semibold">
                    <tr>
                      <th className="px-4 py-3">Plan</th>
                      {currencies.map((c) => (
                        <th key={c.code} className="px-4 py-3 text-right">
                          {c.code} ({c.exchangeRateFromPKR})
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {plans.map((p) => (
                      <tr key={p.code}>
                        <td className="px-4 py-3 font-semibold text-slate-900">{p.name}</td>
                        {currencies.map((c) => {
                          const val =
                            c.code === "PKR"
                              ? p.basePrice
                              : Math.round(p.basePrice * c.exchangeRateFromPKR * 100) / 100;
                          return (
                            <td key={c.code} className="px-4 py-3 text-right font-mono tabular-nums">
                              {c.symbol} {val.toLocaleString()}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {(slug === "plans/new" || editingPlan) && (
            <form
              onSubmit={handleSavePlan}
              className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b pb-3">
                <h2 className="font-display text-base font-bold text-[#0F294A]">
                  {editingPlan ? `Edit Plan — ${editingPlan.name}` : "Create or Update Plan"}
                </h2>
                {editingPlan ? (
                  <button
                    type="button"
                    onClick={() => setEditingPlan(null)}
                    className="text-slate-500 hover:text-slate-900 font-semibold"
                  >
                    Cancel Edit
                  </button>
                ) : null}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Plan Code *</label>
                  <input
                    required
                    value={planForm.code}
                    onChange={(e) => setPlanForm({ ...planForm, code: e.target.value })}
                    placeholder="lifetime_40000"
                    className="w-full rounded-lg border px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Plan Name *</label>
                  <input
                    required
                    value={planForm.name}
                    onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                    placeholder="Starter Lifetime"
                    className="w-full rounded-lg border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Billing Type *</label>
                  <select
                    value={planForm.billingType}
                    onChange={(e) =>
                      setPlanForm({
                        ...planForm,
                        billingType: e.target.value as "monthly" | "yearly" | "lifetime",
                      })
                    }
                    className="w-full rounded-lg border px-3 py-2 bg-white"
                  >
                    <option value="monthly">Monthly Subscription</option>
                    <option value="yearly">Yearly Subscription</option>
                    <option value="lifetime">Lifetime (One-time)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Base Price (PKR) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={planForm.basePrice}
                    onChange={(e) => setPlanForm({ ...planForm, basePrice: e.target.value })}
                    className="w-full rounded-lg border px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Discount Percent (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    value={planForm.discountPercent}
                    onChange={(e) => setPlanForm({ ...planForm, discountPercent: e.target.value })}
                    className="w-full rounded-lg border px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Discount Badge Label
                  </label>
                  <input
                    value={planForm.discountLabel}
                    onChange={(e) => setPlanForm({ ...planForm, discountLabel: e.target.value })}
                    placeholder="Save PKR 6,000 annually"
                    className="w-full rounded-lg border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Max Users (blank = Unlimited)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={planForm.maxUsers}
                    onChange={(e) => setPlanForm({ ...planForm, maxUsers: e.target.value })}
                    className="w-full rounded-lg border px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Max Products (blank = Unlimited)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={planForm.maxProducts}
                    onChange={(e) => setPlanForm({ ...planForm, maxProducts: e.target.value })}
                    className="w-full rounded-lg border px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Users Label</label>
                  <input
                    value={planForm.usersLabel}
                    onChange={(e) => setPlanForm({ ...planForm, usersLabel: e.target.value })}
                    className="w-full rounded-lg border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Products Label</label>
                  <input
                    value={planForm.productsLabel}
                    onChange={(e) => setPlanForm({ ...planForm, productsLabel: e.target.value })}
                    className="w-full rounded-lg border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Branches Label</label>
                  <input
                    value={planForm.branchesLabel}
                    onChange={(e) => setPlanForm({ ...planForm, branchesLabel: e.target.value })}
                    className="w-full rounded-lg border px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <input
                  value={planForm.description}
                  onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Features (one per line)
                </label>
                <textarea
                  rows={4}
                  value={planForm.featuresText}
                  onChange={(e) => setPlanForm({ ...planForm, featuresText: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2"
                />
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={planForm.isActive}
                    onChange={(e) => setPlanForm({ ...planForm, isActive: e.target.checked })}
                  />
                  <span>Active on Public Pricing Page</span>
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-5 py-2 font-semibold text-white hover:bg-[#1E3A5F]"
                >
                  <FiSave className="h-3.5 w-3.5" />
                  <span>Save Plan</span>
                </button>
              </div>
            </form>
          )}

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-600 font-semibold">
                  <tr>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Billing</th>
                    <th className="px-4 py-3">Base Price</th>
                    <th className="px-4 py-3">Limits</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {plans
                    .filter((p) => {
                      if (slug === "plans/monthly") return p.billingType === "monthly";
                      if (slug === "plans/lifetime") return p.billingType === "lifetime";
                      return true;
                    })
                    .map((p) => (
                      <tr key={p.code} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{p.name}</p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {p.code}
                            {p.discountLabel ? ` · ${p.discountLabel}` : ""}
                          </p>
                        </td>
                        <td className="px-4 py-3 capitalize">{p.billingType}</td>
                        <td className="px-4 py-3 font-mono font-semibold text-[#0F294A]">
                          PKR {p.basePrice.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {p.limits?.users ?? "—"} · {p.limits?.products ?? "—"} ·{" "}
                          {p.limits?.branches ?? "—"}
                        </td>
                        <td className="px-4 py-3">{p.isActive ? "Active" : "Inactive"}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => startEditPlan(p)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <FiEdit2 className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. PAYMENTS */}
      {section === "payments" && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative w-full sm:max-w-xs">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Filter payments"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter reference, business, sender, or plan..."
                  className="h-9 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-xs focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
              <select
                value={paymentProviderFilter}
                onChange={(e) => setPaymentProviderFilter(e.target.value)}
                aria-label="Filter by provider"
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              >
                <option value="all">All Providers</option>
                <option value="stripe">Stripe</option>
                <option value="gopayfast">GoPayFast</option>
                <option value="manual_bank_transfer">Manual Bank / Wallet</option>
              </select>
              <select
                value={paymentStatusFilter}
                onChange={(e) => setPaymentStatusFilter(e.target.value)}
                aria-label="Filter by payment status"
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="pending_approval">Pending Approval</option>
                <option value="paid">Paid</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="failed">Failed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              {(search || paymentProviderFilter !== "all" || paymentStatusFilter !== "all") ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPaymentProviderFilter("all");
                    setPaymentStatusFilter("all");
                  }}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Reset Filters
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() =>
                downloadCsvInBrowser(
                  "inventoven-saas-payments.csv",
                  [
                    "Reference",
                    "Business",
                    "Plan",
                    "Provider",
                    "Channel",
                    "Sender",
                    "Payment Date",
                    "Currency",
                    "Amount",
                    "Status",
                  ],
                  filteredPayments.map((p) => [
                    p.reference,
                    p.businessName,
                    p.planName,
                    p.provider,
                    p.manualChannel || "",
                    p.senderName || "",
                    p.paymentDate || "",
                    p.paymentCurrency,
                    p.paymentAmount,
                    p.paymentStatus,
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FiDownload className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-600 font-semibold">
                <tr>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Business / Plan</th>
                  <th className="px-4 py-3">Provider &amp; Channel</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-mono font-semibold">{p.reference}</p>
                      <p className="text-[11px] text-slate-500">
                        {p.paymentDate ? `Paid: ${p.paymentDate}` : p.createdAt}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{p.businessName}</p>
                      <p className="text-[11px] text-slate-500">
                        {p.planName}
                        {p.billingType ? ` (${p.billingType})` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">
                        {p.provider === "manual_bank_transfer"
                          ? p.manualChannel === "wallet"
                            ? "Mobile Wallet"
                            : "Bank Transfer"
                          : p.provider}
                      </p>
                      {p.senderName ? (
                        <p className="text-[11px] text-slate-500">Sender: {p.senderName}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      {p.paymentCurrency} {p.paymentAmount.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 uppercase font-semibold">{p.paymentStatus}</td>
                    <td className="px-4 py-3">
                      {p.provider === "manual_bank_transfer" &&
                      p.paymentStatus === "pending_approval" ? (
                        <ManualPaymentActions paymentId={p.id} hasReceipt={p.hasReceipt} />
                      ) : p.hasReceipt ? (
                        <a
                          href={`/api/saas-admin/payments/${p.id}/receipt`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#1D4ED8] hover:underline font-medium"
                        >
                          View Receipt
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No payment records found.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. TRIALS */}
      {section === "trials" && (
        <div className="space-y-6">
          {slug === "trials/settings" ? (
            <form
              onSubmit={handleSaveTrialSettings}
              className="max-w-xl rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs"
            >
              <h2 className="font-display text-base font-bold text-[#0F294A]">
                Free Trial Configuration
              </h2>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Trial Duration (Days)
                </label>
                <input
                  type="number"
                  min="1"
                  max="90"
                  value={trialSettings.trialDurationDays}
                  onChange={(e) =>
                    setTrialSettings({
                      ...trialSettings,
                      trialDurationDays: Number(e.target.value || 7),
                    })
                  }
                  className="w-full rounded-lg border px-3 py-2 font-mono"
                />
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={trialSettings.autoActivateOnRegistration}
                  onChange={(e) =>
                    setTrialSettings({
                      ...trialSettings,
                      autoActivateOnRegistration: e.target.checked,
                    })
                  }
                />
                <span>Automatically activate free trial on new business registration</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={trialSettings.preventRepeatTrials}
                  onChange={(e) =>
                    setTrialSettings({
                      ...trialSettings,
                      preventRepeatTrials: e.target.checked,
                    })
                  }
                />
                <span>Prevent repeat free trials using email/phone fingerprint matching</span>
              </label>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-5 py-2 font-semibold text-white"
              >
                <FiSave className="h-3.5 w-3.5" />
                <span>Save Trial Settings</span>
              </button>
            </form>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="flex items-center justify-between border-b px-5 py-3.5">
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter trial accounts..."
                  className="w-full max-w-xs rounded-lg border px-3 py-1.5 text-xs"
                />
                <span className="font-mono text-xs text-slate-500">
                  {filteredTrials.length} trial record(s)
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600 font-semibold">
                    <tr>
                      <th className="px-4 py-3">Business</th>
                      <th className="px-4 py-3">Trial Start</th>
                      <th className="px-4 py-3">Trial Expiry</th>
                      <th className="px-4 py-3">State</th>
                      <th className="px-4 py-3 text-right">Extend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredTrials.map((t) => (
                      <tr key={t.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{t.businessName}</p>
                          <p className="text-[11px] text-slate-500">{t.ownerEmail}</p>
                        </td>
                        <td className="px-4 py-3">{formatDateShort(t.trialStartAt)}</td>
                        <td className="px-4 py-3">{formatDateShort(t.trialEndAt)}</td>
                        <td className="px-4 py-3 font-semibold">{t.computedState}</td>
                        <td className="px-4 py-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => void handleExtendTrial(t.id, 7)}
                            className="rounded border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-100"
                          >
                            +7 Days
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleExtendTrial(t.id, 14)}
                            className="rounded border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-100"
                          >
                            +14 Days
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredTrials.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                          No trial records found.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. WEBSITE CMS & INQUIRIES */}
      {section === "website" && (
        <div className="space-y-6">
          {slug === "website/faqs" ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#0F294A]">
                  Pricing &amp; Public FAQs
                </h2>
                <button
                  type="button"
                  onClick={() => setFaqs([...faqs, { q: "", a: "" }])}
                  className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 font-semibold"
                >
                  <FiPlus className="h-3.5 w-3.5" />
                  <span>Add FAQ</span>
                </button>
              </div>
              {faqs.map((item, idx) => (
                <div key={idx} className="rounded-lg border border-slate-200 p-4 space-y-2">
                  <input
                    value={item.q}
                    onChange={(e) => {
                      const next = [...faqs];
                      next[idx] = { ...next[idx], q: e.target.value };
                      setFaqs(next);
                    }}
                    placeholder="Question"
                    className="w-full rounded border px-3 py-1.5 font-semibold"
                  />
                  <textarea
                    rows={2}
                    value={item.a}
                    onChange={(e) => {
                      const next = [...faqs];
                      next[idx] = { ...next[idx], a: e.target.value };
                      setFaqs(next);
                    }}
                    placeholder="Answer"
                    className="w-full rounded border px-3 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => setFaqs(faqs.filter((_, i) => i !== idx))}
                    className="text-red-700 hover:underline"
                  >
                    Remove FAQ
                  </button>
                </div>
              ))}
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveWebsiteSection("faqs", faqs)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-5 py-2 font-semibold text-white"
              >
                <FiSave className="h-3.5 w-3.5" />
                <span>Publish FAQs</span>
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveWebsiteSection(websiteKey, activeWebsiteObj);
              }}
              className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs max-w-3xl"
            >
              <h2 className="font-display text-base font-bold text-[#0F294A] capitalize">
                {websiteKey} Page Copy Editor
              </h2>
              <div className="grid grid-cols-1 gap-4">
                {Object.entries(activeWebsiteObj).map(([fieldKey, val]) => (
                  <div key={fieldKey}>
                    <label className="block font-semibold text-slate-700 mb-1 capitalize">
                      {fieldKey.replace(/([A-Z])/g, " $1")}
                    </label>
                    {String(val ?? "").length > 90 ? (
                      <textarea
                        rows={3}
                        value={String(val ?? "")}
                        onChange={(e) =>
                          setWebsiteSections({
                            ...websiteSections,
                            [websiteKey]: { ...activeWebsiteObj, [fieldKey]: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border px-3 py-2"
                      />
                    ) : (
                      <input
                        value={String(val ?? "")}
                        onChange={(e) =>
                          setWebsiteSections({
                            ...websiteSections,
                            [websiteKey]: { ...activeWebsiteObj, [fieldKey]: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border px-3 py-2"
                      />
                    )}
                  </div>
                ))}
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-5 py-2 font-semibold text-white"
              >
                <FiSave className="h-3.5 w-3.5" />
                <span>Publish {websiteKey} Content</span>
              </button>
            </form>
          )}

          {slug === "website/contact" && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b px-5 py-4">
                <h2 className="font-display text-base font-bold text-[#0F294A]">
                  Public Contact Inquiries
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-600 font-semibold">
                    <tr>
                      <th className="px-4 py-3">Subject &amp; Message</th>
                      <th className="px-4 py-3">Sender</th>
                      <th className="px-4 py-3">Submitted</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {inquiries.map((q) => (
                      <tr key={q.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{q.subject}</p>
                          <p className="text-[11px] text-slate-500 max-w-md">{q.message}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium">{q.name}</p>
                          <p className="text-[11px] text-slate-500">{q.email}</p>
                        </td>
                        <td className="px-4 py-3">{formatDateShort(q.createdAt)}</td>
                        <td className="px-4 py-3">
                          <select
                            value={q.status}
                            onChange={(e) =>
                              void updateInquiryStatus(
                                q.id,
                                e.target.value as "new" | "reviewed" | "resolved"
                              )
                            }
                            className="rounded border px-2 py-1 bg-white"
                          >
                            <option value="new">New</option>
                            <option value="reviewed">Reviewed</option>
                            <option value="resolved">Resolved</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                    {inquiries.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                          No contact inquiries submitted yet.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. CURRENCIES */}
      {section === "currencies" && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b px-5 py-4">
            <h2 className="font-display text-base font-bold text-[#0F294A]">
              Display &amp; Settlement Currency Configuration (Base: PKR)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-600 font-semibold">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Currency Name</th>
                  <th className="px-4 py-3">Exchange Rate from 1 PKR</th>
                  <th className="px-4 py-3">Active</th>
                  <th className="px-4 py-3 text-right">Save</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {currencies.map((c) => {
                  const edit = rateEdits[c.code] || {
                    rate: String(c.exchangeRateFromPKR),
                    isActive: c.isActive,
                  };
                  return (
                    <tr key={c.code}>
                      <td className="px-4 py-3 font-mono font-bold">
                        {c.code} {c.isDefault ? "(Default)" : ""}
                      </td>
                      <td className="px-4 py-3">
                        {c.name} ({c.symbol})
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          step="0.0001"
                          disabled={c.code === "PKR"}
                          value={edit.rate}
                          onChange={(e) =>
                            setRateEdits({
                              ...rateEdits,
                              [c.code]: { ...edit, rate: e.target.value },
                            })
                          }
                          className="w-32 rounded border px-2.5 py-1 font-mono disabled:bg-slate-100"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          disabled={c.code === "PKR"}
                          checked={edit.isActive}
                          onChange={(e) =>
                            setRateEdits({
                              ...rateEdits,
                              [c.code]: { ...edit, isActive: e.target.checked },
                            })
                          }
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={saving || c.code === "PKR"}
                          onClick={() => void handleSaveCurrency(c.code)}
                          className="inline-flex items-center gap-1 rounded bg-[#0F294A] px-3 py-1 font-semibold text-white disabled:opacity-40"
                        >
                          <FiCheck className="h-3 w-3" />
                          <span>Save</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. NOTIFICATIONS */}
      {section === "notifications" && (
        <div className="space-y-6">
          {slug === "notifications/email-templates" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveSettingGroup("email_templates");
              }}
              className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs"
            >
              <h2 className="font-display text-base font-bold text-[#0F294A]">
                Notification Email Templates
              </h2>
              {Object.entries(settingsMap.email_templates || {}).map(([k, v]) => (
                <div key={k}>
                  <label className="block font-semibold text-slate-700 mb-1 capitalize">
                    {k.replace(/([A-Z])/g, " $1")}
                  </label>
                  <input
                    value={String(v ?? "")}
                    onChange={(e) =>
                      setSettingsMap({
                        ...settingsMap,
                        email_templates: {
                          ...(settingsMap.email_templates || {}),
                          [k]: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-lg border px-3 py-2"
                  />
                </div>
              ))}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-5 py-2 font-semibold text-white"
              >
                <FiSave className="h-3.5 w-3.5" />
                <span>Save Templates</span>
              </button>
            </form>
          ) : (
            <div className="space-y-6">
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="border-b px-5 py-4">
                  <h2 className="font-display text-base font-bold text-[#0F294A]">
                    Platform Notification Log
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 uppercase text-slate-600 font-semibold">
                      <tr>
                        <th className="px-4 py-3">Business</th>
                        <th className="px-4 py-3">Title &amp; Message</th>
                        <th className="px-4 py-3">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {notifications.map((n) => (
                        <tr key={n.id}>
                          <td className="px-4 py-3 font-semibold">{n.businessName}</td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{n.title}</p>
                            <p className="text-[11px] text-slate-600">{n.message}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-500">
                            {formatDateTime(n.createdAt)}
                          </td>
                        </tr>
                      ))}
                      {notifications.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="px-4 py-8 text-center text-slate-500">
                            No notifications generated yet.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="flex items-center justify-between border-b px-5 py-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0F294A]">
                      Transactional Email Audit Log (EmailLog)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Recent OTPs, welcome emails, order confirmations, payment reviews, and trial reminders.
                    </p>
                  </div>
                  <Link
                    href="/saas-admin/settings/email"
                    className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Configure SMTP Settings
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 uppercase text-slate-600 font-semibold">
                      <tr>
                        <th className="px-4 py-3">Recipient</th>
                        <th className="px-4 py-3">Event / Subject</th>
                        <th className="px-4 py-3">Context</th>
                        <th className="px-4 py-3">Delivery</th>
                        <th className="px-4 py-3">Sent At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {emailLogs.map((e) => (
                        <tr key={e.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {e.recipientEmail}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-800">{e.subject}</p>
                            <p className="font-mono text-[11px] text-slate-500">{e.eventType}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {[e.businessName, e.planName, e.amountLabel].filter(Boolean).join(" · ") || "—"}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                e.deliveryStatus === "sent"
                                  ? "bg-green-100 text-green-800"
                                  : e.deliveryStatus === "failed"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {e.deliveryStatus}
                            </span>
                            {e.errorMessage ? (
                              <p className="mt-1 text-[11px] text-red-700">{e.errorMessage}</p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-slate-500">
                            {formatDateTime(e.createdAt)}
                          </td>
                        </tr>
                      ))}
                      {emailLogs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                            No transactional emails dispatched yet.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 8. REPORTS & DASHBOARD SUB-STATISTICS */}
      {section === "reports" && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-600">Date Range:</span>
              <input
                type="date"
                value={reportFrom}
                onChange={(e) => setReportFrom(e.target.value)}
                className="rounded border px-2.5 py-1.5"
              />
              <span>to</span>
              <input
                type="date"
                value={reportTo}
                onChange={(e) => setReportTo(e.target.value)}
                className="rounded border px-2.5 py-1.5"
              />
              <button
                type="button"
                onClick={() => {
                  setReportFrom("");
                  setReportTo("");
                }}
                className="rounded border px-3 py-1.5 font-semibold"
              >
                Reset
              </button>
            </div>
            {reportData ? (
              <button
                type="button"
                onClick={() =>
                  downloadCsvInBrowser(
                    "inventoven-saas-report.csv",
                    ["Plan", "Paid Count", "Revenue PKR"],
                    reportData.revenueByPlan.map((r) => [r.planCode, r.count, r.amountPKR])
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold"
              >
                <FiDownload className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </button>
            ) : null}
          </div>

          {reportData ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: "Verified Revenue (PKR)",
                    val: `PKR ${reportData.summary.totalRevenuePKR.toLocaleString()}`,
                  },
                  {
                    label: "Estimated MRR (PKR)",
                    val: `PKR ${reportData.summary.mrrPKR.toLocaleString()}`,
                  },
                  {
                    label: "Registered Businesses",
                    val: `${reportData.summary.totalBusinesses} (${reportData.summary.activeBusinesses} active)`,
                  },
                  {
                    label: "Trial Conversion Rate",
                    val: `${reportData.summary.trialConversionRate}%`,
                  },
                ].map((c) => (
                  <div key={c.label} className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-medium text-slate-500">{c.label}</p>
                    <p className="mt-2 font-mono text-xl font-bold text-[#0F294A] tabular-nums">
                      {c.val}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <h2 className="font-display text-base font-bold text-[#0F294A] mb-4">
                    Revenue by Plan (PKR Equivalent)
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 uppercase text-slate-600">
                        <tr>
                          <th className="px-3 py-2">Plan</th>
                          <th className="px-3 py-2 text-right">Payments</th>
                          <th className="px-3 py-2 text-right">Amount (PKR)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {reportData.revenueByPlan.map((r) => (
                          <tr key={r.planCode}>
                            <td className="px-3 py-2.5 font-mono font-semibold">{r.planCode}</td>
                            <td className="px-3 py-2.5 text-right font-mono">{r.count}</td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold">
                              PKR {r.amountPKR.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                        {reportData.revenueByPlan.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="px-3 py-6 text-center text-slate-500">
                              No verified revenue transactions recorded in this period.
                            </td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <h2 className="font-display text-base font-bold text-[#0F294A] mb-4">
                    Payments by Provider
                  </h2>
                  <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 uppercase text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Provider</th>
                        <th className="px-3 py-2 text-right">Count</th>
                        <th className="px-3 py-2 text-right">Amount (PKR)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {reportData.paymentsByProvider.map((p) => (
                        <tr key={p.provider}>
                          <td className="px-3 py-2.5 font-semibold">{p.provider}</td>
                          <td className="px-3 py-2.5 text-right font-mono">{p.count}</td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold">
                            PKR {p.amountPKR.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                      {reportData.paymentsByProvider.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="px-3 py-6 text-center text-slate-500">
                            No verified provider transactions in this period.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* 9. ADMINS & ROLES & ACTIVITY LOGS */}
      {section === "admins" && (
        <div className="space-y-6">
          {slug === "admins/new" ? (
            <form
              onSubmit={handleCreateAdmin}
              className="max-w-xl rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs"
            >
              <h2 className="font-display text-base font-bold text-[#0F294A]">
                Add SaaS Administrator
              </h2>
              <div>
                <label htmlFor="saas-new-fullname" className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  id="saas-new-fullname"
                  required
                  value={newAdminForm.fullName}
                  onChange={(e) => setNewAdminForm({ ...newAdminForm, fullName: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="saas-new-email" className="block font-semibold text-slate-700 mb-1">Email *</label>
                <input
                  id="saas-new-email"
                  type="email"
                  required
                  value={newAdminForm.email}
                  onChange={(e) => setNewAdminForm({ ...newAdminForm, email: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <PasswordInput
                id="saas-new-password"
                name="password"
                label="Password"
                value={newAdminForm.password}
                onChange={(val) => setNewAdminForm({ ...newAdminForm, password: val })}
                placeholder="Minimum 8 characters"
                helperText="At least 8 characters required."
                autoComplete="new-password"
                required
              />
              <div>
                <label htmlFor="saas-new-role" className="block font-semibold text-slate-700 mb-1">Admin Role</label>
                <select
                  id="saas-new-role"
                  value={newAdminForm.adminRoleId}
                  onChange={(e) =>
                    setNewAdminForm({ ...newAdminForm, adminRoleId: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 bg-white text-sm"
                >
                  <option value="">Default (Support Admin)</option>
                  {adminRoles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0F294A] px-5 font-semibold text-white hover:bg-[#1E3A5F] disabled:opacity-60"
              >
                <FiPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Create SaaS Admin</span>
              </button>
            </form>
          ) : slug === "admins/roles" ? (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-600 font-semibold">
                  <tr>
                    <th className="px-4 py-3">Role Name</th>
                    <th className="px-4 py-3">Slug</th>
                    <th className="px-4 py-3">Permissions</th>
                    <th className="px-4 py-3">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {adminRoles.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{r.name}</td>
                      <td className="px-4 py-3 font-mono">{r.slug}</td>
                      <td className="px-4 py-3 text-slate-600">{r.permissions.join(", ")}</td>
                      <td className="px-4 py-3">{r.isSystem ? "System" : "Custom"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          ) : slug === "admins/activity-logs" ? (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-600 font-semibold">
                  <tr>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Resource</th>
                    <th className="px-4 py-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activityLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 font-semibold">{l.actorEmail}</td>
                      <td className="px-4 py-3 font-mono">{l.action}</td>
                      <td className="px-4 py-3">
                        {l.resourceType} ({l.resourceId})
                      </td>
                      <td className="px-4 py-3 text-slate-500">{formatDateTime(l.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-600 font-semibold">
                  <tr>
                    <th className="px-4 py-3">Administrator</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {admins.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{a.fullName}</td>
                      <td className="px-4 py-3">{a.email}</td>
                      <td className="px-4 py-3">{a.roleName}</td>
                      <td className="px-4 py-3">{a.isActive ? "Active" : "Suspended"}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleToggleAdmin(a.id, !a.isActive)}
                          className="rounded border px-2.5 py-1 font-semibold hover:bg-slate-100"
                        >
                          {a.isActive ? "Suspend" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 10. SETTINGS */}
      {section === "settings" && (
        <div className="space-y-6">
          {slug === "settings/payment-gateways" ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs max-w-2xl">
              <div className="flex items-center gap-2">
                <FiShield className="h-4 w-4 text-[#1D4ED8]" />
                <h2 className="font-display text-base font-bold text-[#0F294A]">
                  Server Environment Integration Status
                </h2>
              </div>
              <p className="text-slate-600">
                Payment gateway secrets and OAuth keys live strictly in server environment variables and are never transmitted to the browser.
              </p>
              <div className="divide-y divide-slate-200 border rounded-lg">
                {[
                  { label: "Stripe (Secret + Webhook)", ok: integrations.stripeConfigured },
                  { label: "GoPayFast (Merchant + Secured Key)", ok: integrations.gopayfastConfigured },
                  { label: "Cloudinary Receipt & Media Storage", ok: integrations.cloudinaryConfigured },
                  { label: "Google OAuth Sign-In", ok: integrations.googleOauthConfigured },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between px-4 py-3">
                    <span className="font-medium text-slate-800">{item.label}</span>
                    <span
                      className={`font-semibold ${
                        item.ok ? "text-green-700" : "text-amber-700"
                      }`}
                    >
                      {item.ok ? "Configured" : "Not Configured"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            (() => {
              const settingKey =
                slug === "settings/company"
                  ? "company_info"
                  : slug === "settings/bank-details"
                  ? "bank_details"
                  : slug === "settings/email"
                  ? "email_settings"
                  : slug === "settings/security"
                  ? "security_settings"
                  : "system_settings";
              const obj = settingsMap[settingKey] || {};
              return (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveSettingGroup(settingKey);
                  }}
                  className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs"
                >
                  <h2 className="font-display text-base font-bold text-[#0F294A]">
                    {spec.title}
                  </h2>
                  {Object.entries(obj)
                    .filter(([k]) => k !== "smtpPassConfigured")
                    .map(([k, val]) => (
                      <div key={k}>
                        <label className="block font-semibold text-slate-700 mb-1 capitalize">
                          {k.replace(/([A-Z])/g, " $1")}
                        </label>
                        {typeof val === "boolean" ? (
                          <input
                            type="checkbox"
                            checked={Boolean(val)}
                            onChange={(e) =>
                              setSettingsMap({
                                ...settingsMap,
                                [settingKey]: { ...obj, [k]: e.target.checked },
                              })
                            }
                          />
                        ) : String(val ?? "").length > 90 ? (
                          <textarea
                            rows={3}
                            value={String(val ?? "")}
                            onChange={(e) =>
                              setSettingsMap({
                                ...settingsMap,
                                [settingKey]: { ...obj, [k]: e.target.value },
                              })
                            }
                            className="w-full rounded-lg border px-3 py-2"
                          />
                        ) : (
                          <input
                            type={k === "smtpPass" ? "password" : typeof val === "number" ? "number" : "text"}
                            value={String(val ?? "")}
                            onChange={(e) =>
                              setSettingsMap({
                                ...settingsMap,
                                [settingKey]: {
                                  ...obj,
                                  [k]: typeof val === "number" ? Number(e.target.value) : e.target.value,
                                },
                              })
                            }
                            className="w-full rounded-lg border px-3 py-2"
                          />
                        )}
                      </div>
                    ))}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-5 py-2 font-semibold text-white"
                    >
                      <FiSave className="h-3.5 w-3.5" />
                      <span>Save Settings</span>
                    </button>
                    {settingKey === "email_settings" ? (
                      <Link
                        href="/saas-admin/notifications/payments"
                        className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                      >
                        View Email Delivery Audit Log ({emailLogs.length})
                      </Link>
                    ) : null}
                  </div>
                </form>
              );
            })()
          )}
        </div>
      )}
    </div>
  );
}
