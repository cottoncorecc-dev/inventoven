"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FiDownload, FiPlus, FiRotateCcw, FiSave, FiUpload } from "react-icons/fi";
import { ModuleHeader, QuickLinkBar } from "@/components/business/modules/ui-helpers";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateTime } from "@/lib/utils/format";

interface BusinessSettingsData {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  defaultCurrency: "PKR" | "USD" | "GBP" | "SAR" | "AED";
  invoicePrefix: string;
  invoiceFooter: string;
  logoUrl?: string;
  registrationNumber: string;
  taxNumber: string;
  timezone: string;
  allowNegativeStock: boolean;
  allowFifoOverride: boolean;
  requireOrderVerification: boolean;
  termsAndConditions: string;
  orderVerificationTerms: string;
  emailNotifications: boolean;
}

interface BackupRow {
  id: string;
  backupCode: string;
  counts: Record<string, number>;
  notes?: string;
  createdByEmail: string;
  createdAt: string;
  restoredAt?: string;
}

const LINKS = [
  { label: "Business Profile", href: "/app/settings/profile" },
  { label: "Invoice & Policies", href: "/app/settings/invoice" },
  { label: "Terms & Conditions", href: "/app/settings/terms" },
  { label: "Backup & Recovery", href: "/app/settings/backup" },
  { label: "Account Settings", href: "/app/settings/account" },
];

export default function SettingsWorkspace({
  mode,
}: {
  mode: "profile" | "invoice" | "terms" | "backup" | "account";
}) {
  const { addToast } = useToast();
  const [biz, setBiz] = useState<BusinessSettingsData | null>(null);
  const [account, setAccount] = useState<{
    fullName: string;
    email: string;
    phone: string;
    role: string;
    authProvider: string;
  } | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [backups, setBackups] = useState<BackupRow[]>([]);
  const [backupNote, setBackupNote] = useState("");
  const [confirmRestore, setConfirmRestore] = useState<{
    mode: "snapshot" | "upload";
    backupId?: string;
    label: string;
    snapshotJson?: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const loadData = useCallback(async () => {
    const res = await fetch("/api/app/settings");
    if (res.ok) {
      const j = await res.json();
      setBiz(j.business);
      setAccount(j.account);
    }
    if (mode === "backup") {
      const bRes = await fetch("/api/app/settings/backup");
      if (bRes.ok) {
        const bj = await bRes.json();
        setBackups(bj.backups || []);
      }
    }
  }, [mode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !biz) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append("purpose", "business_logos");
      fd.append("file", file);
      const res = await fetch("/api/app/uploads", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Logo Upload Failed", message: json.error });
      } else {
        setBiz({ ...biz, logoUrl: json.url || "" });
        addToast({
          type: "success",
          title: "Logo uploaded",
          message: "Click Save Business Profile to store this logo.",
        });
      }
    } finally {
      setUploadingLogo(false);
      e.target.value = "";
    }
  }

  async function saveBusinessSection(e: React.FormEvent) {
    e.preventDefault();
    if (!biz) return;
    setSaving(true);
    try {
      const res = await fetch("/api/app/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section: mode, ...biz }),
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

  async function saveAccountSection(e: React.FormEvent) {
    e.preventDefault();
    if (!account) return;
    setSaving(true);
    try {
      const res = await fetch("/api/app/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "account",
          fullName: account.fullName,
          phone: account.phone,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Failed", message: json.error });
      } else {
        addToast({ type: "success", title: json.message });
        setCurrentPassword("");
        setNewPassword("");
      }
    } finally {
      setSaving(false);
    }
  }

  async function createBackup() {
    setSaving(true);
    try {
      const res = await fetch("/api/app/settings/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", notes: backupNote }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Backup Failed", message: json.error });
      } else {
        addToast({ type: "success", title: json.message });
        setBackupNote("");
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  }

  async function downloadBackup(id: string) {
    const res = await fetch(`/api/app/settings/backup?downloadId=${id}`);
    const json = await res.json();
    if (res.ok && json.backup) {
      const blob = new Blob([json.backup.snapshotJson], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${json.backup.backupCode}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  }

  async function executeRestore() {
    if (!confirmRestore) return;
    setSaving(true);
    try {
      const payload =
        confirmRestore.mode === "upload"
          ? { action: "restore_upload", snapshotJson: confirmRestore.snapshotJson }
          : { action: "restore", backupId: confirmRestore.backupId };
      const res = await fetch("/api/app/settings/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Restore Failed", message: json.error });
      } else {
        addToast({ type: "success", title: json.message });
        await loadData();
      }
    } finally {
      setSaving(false);
      setConfirmRestore(null);
    }
  }

  async function handleBackupFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".json")) {
      addToast({ type: "error", title: "Invalid File", message: "Please select a .json backup file." });
      e.target.value = "";
      return;
    }
    const text = await file.text();
    setConfirmRestore({
      mode: "upload",
      label: `uploaded file "${file.name}"`,
      snapshotJson: text,
    });
    e.target.value = "";
  }

  return (
    <div className="space-y-5">
      <ModuleHeader
        breadcrumbs={[
          { label: "Workspace", href: "/app/dashboard" },
          { label: "Settings" },
          { label: mode },
        ]}
        title={
          mode === "profile"
            ? "Business Profile Settings"
            : mode === "invoice"
            ? "Invoice & Inventory Policy Settings"
            : mode === "terms"
            ? "Terms & Conditions"
            : mode === "backup"
            ? "Backup & Controlled Recovery"
            : "Personal Account Settings"
        }
        subtitle="Configure workspace policies, invoice numbering, verification terms, and tenant backups."
      />
      <QuickLinkBar links={LINKS} activeHref={`/app/settings/${mode}`} />

      {mode === "profile" && biz && (
        <form
          onSubmit={saveBusinessSection}
          className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs"
        >
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Business Name *</label>
            <input
              required
              value={biz.name}
              onChange={(e) => setBiz({ ...biz, name: e.target.value })}
              className="w-full rounded-lg border px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Business Email *</label>
            <input
              type="email"
              required
              value={biz.email}
              onChange={(e) => setBiz({ ...biz, email: e.target.value })}
              className="w-full rounded-lg border px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Phone</label>
            <input
              value={biz.phone}
              onChange={(e) => setBiz({ ...biz, phone: e.target.value })}
              className="w-full rounded-lg border px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Default Currency</label>
            <select
              value={biz.defaultCurrency}
              onChange={(e) =>
                setBiz({
                  ...biz,
                  defaultCurrency: e.target.value as BusinessSettingsData["defaultCurrency"],
                })
              }
              className="w-full rounded-lg border px-3 py-2 bg-white"
            >
              <option value="PKR">PKR</option>
              <option value="USD">USD</option>
              <option value="GBP">GBP</option>
              <option value="SAR">SAR</option>
              <option value="AED">AED</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">City</label>
            <input
              value={biz.city}
              onChange={(e) => setBiz({ ...biz, city: e.target.value })}
              className="w-full rounded-lg border px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Country</label>
            <input
              value={biz.country}
              onChange={(e) => setBiz({ ...biz, country: e.target.value })}
              className="w-full rounded-lg border px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Tax / NTN Number</label>
            <input
              value={biz.taxNumber}
              onChange={(e) => setBiz({ ...biz, taxNumber: e.target.value })}
              className="w-full rounded-lg border px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Timezone</label>
            <input
              value={biz.timezone}
              onChange={(e) => setBiz({ ...biz, timezone: e.target.value })}
              className="w-full rounded-lg border px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Address</label>
            <input
              value={biz.address}
              onChange={(e) => setBiz({ ...biz, address: e.target.value })}
              className="w-full rounded-lg border px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">
              Business Logo (Cloudinary)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {biz.logoUrl ? (
                <img
                  src={biz.logoUrl}
                  alt={biz.name}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-lg border border-slate-200 object-contain bg-white"
                />
              ) : null}
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                <FiUpload className="h-3.5 w-3.5" />
                <span>{uploadingLogo ? "Uploading..." : "Upload Business Logo"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  disabled={uploadingLogo}
                  className="hidden"
                />
              </label>
              {biz.logoUrl ? (
                <button
                  type="button"
                  onClick={() => setBiz({ ...biz, logoUrl: "" })}
                  className="text-red-700 hover:underline"
                >
                  Remove Logo
                </button>
              ) : null}
            </div>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-5 py-2.5 font-semibold text-white"
            >
              <FiSave className="h-4 w-4" />
              Save Business Profile
            </button>
          </div>
        </form>
      )}

      {mode === "invoice" && biz && (
        <form
          onSubmit={saveBusinessSection}
          className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Invoice Prefix
              </label>
              <input
                value={biz.invoicePrefix}
                onChange={(e) => setBiz({ ...biz, invoicePrefix: e.target.value.toUpperCase() })}
                className="w-full rounded-lg border px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Invoice Footer Note
              </label>
              <input
                value={biz.invoiceFooter}
                onChange={(e) => setBiz({ ...biz, invoiceFooter: e.target.value })}
                className="w-full rounded-lg border px-3 py-2"
              />
            </div>
          </div>

          <div className="space-y-2.5 border-t pt-4">
            <p className="font-bold text-slate-900">Operational &amp; Inventory Policies</p>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={biz.allowNegativeStock}
                onChange={(e) => setBiz({ ...biz, allowNegativeStock: e.target.checked })}
              />
              Allow negative stock sales when batch inventory reaches 0
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={biz.allowFifoOverride}
                onChange={(e) => setBiz({ ...biz, allowFifoOverride: e.target.checked })}
              />
              Allow authorized users to override FIFO batch selection with audit reason
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={biz.requireOrderVerification}
                onChange={(e) =>
                  setBiz({ ...biz, requireOrderVerification: e.target.checked })
                }
              />
              Require shop owner verification approval before dispatching submitted orders
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={biz.emailNotifications}
                onChange={(e) => setBiz({ ...biz, emailNotifications: e.target.checked })}
              />
              Enable workspace notifications for low stock and order verification
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-5 py-2.5 font-semibold text-white"
          >
            <FiSave className="h-4 w-4" />
            Save Policies
          </button>
        </form>
      )}

      {mode === "terms" && biz && (
        <form
          onSubmit={saveBusinessSection}
          className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs"
        >
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Invoice Terms &amp; Conditions
            </label>
            <textarea
              rows={4}
              value={biz.termsAndConditions}
              onChange={(e) => setBiz({ ...biz, termsAndConditions: e.target.value })}
              className="w-full rounded-lg border px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Public Order Verification Terms (Shown on Shop Owner Signature Page)
            </label>
            <textarea
              rows={4}
              value={biz.orderVerificationTerms}
              onChange={(e) => setBiz({ ...biz, orderVerificationTerms: e.target.value })}
              className="w-full rounded-lg border px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-5 py-2.5 font-semibold text-white"
          >
            <FiSave className="h-4 w-4" />
            Save Terms
          </button>
        </form>
      )}

      {mode === "backup" && (
        <div className="space-y-4 text-xs">
          <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={backupNote}
              onChange={(e) => setBackupNote(e.target.value)}
              placeholder="Backup snapshot note (optional)..."
              className="flex-1 min-w-[220px] rounded-lg border px-3 py-2"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => void createBackup()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white"
            >
              <FiPlus className="h-4 w-4" />
              Create Tenant JSON Backup
            </button>
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
              <FiUpload className="h-4 w-4" />
              Restore from JSON File
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleBackupFileUpload(e)}
                className="hidden"
              />
            </label>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Backup Code</th>
                    <th className="px-4 py-3 font-semibold">Created</th>
                    <th className="px-4 py-3 font-semibold">Records</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {backups.map((b) => (
                    <tr key={b.id}>
                      <td className="px-4 py-3 font-mono font-bold">{b.backupCode}</td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDateTime(b.createdAt)} · {b.createdByEmail}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        Products: {b.counts?.products ?? 0}, Customers:{" "}
                        {b.counts?.customers ?? 0}, Invoices: {b.counts?.salesInvoices ?? 0}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => void downloadBackup(b.id)}
                          className="inline-flex items-center gap-1 rounded border px-2.5 py-1 font-semibold"
                        >
                          <FiDownload className="h-3 w-3" />
                          JSON
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmRestore({
                              mode: "snapshot",
                              backupId: b.id,
                              label: `snapshot ${b.backupCode}`,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded bg-[#1D4ED8] px-2.5 py-1 font-semibold text-white"
                        >
                          <FiRotateCcw className="h-3 w-3" />
                          Controlled Restore
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <ConfirmDialog
            open={Boolean(confirmRestore)}
            title="Confirm Workspace Restore"
            description={`Are you sure you want to restore master records from ${confirmRestore?.label ?? "this backup"}? Existing tenant records will not be overwritten, and ownership will be strictly verified.`}
            confirmLabel="Confirm Restore"
            loading={saving}
            onConfirm={() => void executeRestore()}
            onCancel={() => setConfirmRestore(null)}
          />
        </div>
      )}

      {mode === "account" && account && (
        <form
          onSubmit={saveAccountSection}
          className="max-w-xl rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs"
        >
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              required
              value={account.fullName}
              onChange={(e) => setAccount({ ...account, fullName: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email</label>
              <input
                disabled
                value={account.email}
                className="w-full rounded-lg border bg-slate-50 px-3 py-2 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone</label>
              <input
                value={account.phone}
                onChange={(e) => setAccount({ ...account, phone: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="border-t pt-4 space-y-3">
            <p className="font-bold text-slate-900">Change Password (Optional)</p>
            <PasswordInput
              id="settings-current-password"
              name="currentPassword"
              label="Current Password"
              required={false}
              value={currentPassword}
              onChange={setCurrentPassword}
              placeholder="Enter current password"
            />
            <PasswordInput
              id="settings-new-password"
              name="newPassword"
              label="New Password"
              required={false}
              value={newPassword}
              onChange={setNewPassword}
              placeholder="Minimum 8 characters"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-5 py-2.5 font-semibold text-white"
          >
            <FiSave className="h-4 w-4" />
            Save Account Settings
          </button>
        </form>
      )}
    </div>
  );
}
