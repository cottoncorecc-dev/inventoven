"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FiSearch, FiShield, FiUserPlus } from "react-icons/fi";
import {
  ModuleHeader,
  QuickLinkBar,
  SkeletonTableRows,
  StatusBadge,
} from "@/components/business/modules/ui-helpers";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateShort, formatDateTime } from "@/lib/utils/format";

interface MemberRow {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  role: "owner" | "manager" | "salesman";
  status: "active" | "suspended";
  permissions: string[];
  maxDiscountPercent: number;
  salesTarget: number;
  lastLoginAt?: string | null;
}

interface PermMeta {
  key: string;
  label: string;
  group: string;
}

const USER_LINKS = [
  { label: "All Users", href: "/app/users" },
  { label: "Add User", href: "/app/users/new" },
  { label: "Roles & Permissions", href: "/app/users/roles" },
];

const LOG_LINKS = [
  { label: "User Activity", href: "/app/activity-logs/users" },
  { label: "Transaction Logs", href: "/app/activity-logs/transactions" },
];

export default function UsersActivityWorkspace({
  mode,
}: {
  mode: "users" | "users-new" | "users-roles" | "logs-users" | "logs-transactions";
}) {
  const { addToast } = useToast();
  const [memberships, setMemberships] = useState<MemberRow[]>([]);
  const [allPerms, setAllPerms] = useState<PermMeta[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [editPerms, setEditPerms] = useState<string[]>([]);
  const [editMaxDisc, setEditMaxDisc] = useState("10");
  const [editTarget, setEditTarget] = useState("0");

  // Add user state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"manager" | "salesman">("salesman");
  const [password, setPassword] = useState("");
  const [newMaxDisc, setNewMaxDisc] = useState("10");

  // Activity logs
  const [logs, setLogs] = useState<Record<string, unknown>[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode.startsWith("users")) {
        const res = await fetch("/api/app/users");
        if (res.ok) {
          const j = await res.json();
          setMemberships(j.memberships || []);
          setAllPerms(j.allPermissions || []);
        }
      } else {
        const kind = mode === "logs-transactions" ? "transactions" : "user";
        const res = await fetch(`/api/app/activity?kind=${kind}&q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const j = await res.json();
          setLogs(j.entries || []);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [mode, q]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/app/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        email,
        phone,
        role,
        password,
        maxDiscountPercent: Number(newMaxDisc || 10),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      setFullName("");
      setEmail("");
      setPhone("");
      setPassword("");
      await loadData();
    }
  }

  async function toggleStatus(m: MemberRow) {
    const nextStatus = m.status === "active" ? "suspended" : "active";
    const res = await fetch("/api/app/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ membershipId: m.id, status: nextStatus }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      await loadData();
    }
  }

  async function saveMemberPermissions(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMemberId) return;
    const res = await fetch("/api/app/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        membershipId: selectedMemberId,
        permissions: editPerms,
        maxDiscountPercent: Number(editMaxDisc),
        salesTarget: Number(editTarget),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Save Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      await loadData();
    }
  }

  const isLogs = mode.startsWith("logs-");

  return (
    <div className="space-y-5">
      <ModuleHeader
        breadcrumbs={[
          { label: "Workspace", href: "/app/dashboard" },
          { label: isLogs ? "Activity Logs" : "User Management" },
          {
            label:
              mode === "users"
                ? "All Users"
                : mode === "users-new"
                ? "Add User"
                : mode === "users-roles"
                ? "Roles & Permissions"
                : mode === "logs-users"
                ? "User Activity"
                : "Transaction Logs",
          },
        ]}
        title={
          mode === "users-new"
            ? "Add Workspace Team Member"
            : mode === "users-roles"
            ? "Granular Roles & Permissions"
            : mode === "users"
            ? "Team Members Directory"
            : mode === "logs-transactions"
            ? "Immutable Transaction Audit Logs"
            : "User Activity Logs"
        }
        subtitle={
          isLogs
            ? "Read-only chronological audit trail of financial, stock, and user events."
            : "Manage managers and salesmen, activate/deactivate accounts, and configure granular module permissions."
        }
      />
      <QuickLinkBar
        links={isLogs ? LOG_LINKS : USER_LINKS}
        activeHref={
          mode === "users"
            ? "/app/users"
            : mode === "users-new"
            ? "/app/users/new"
            : mode === "users-roles"
            ? "/app/users/roles"
            : mode === "logs-users"
            ? "/app/activity-logs/users"
            : "/app/activity-logs/transactions"
        }
      />

      {mode === "users" && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Member</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold text-right">Max Disc</th>
                  <th className="px-4 py-3 font-semibold">Last Active</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <SkeletonTableRows columns={6} rows={4} />
                ) : (
                  memberships.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{m.fullName}</p>
                        <p className="text-[11px] text-slate-500">{m.email}</p>
                      </td>
                      <td className="px-4 py-3 uppercase font-semibold">{m.role}</td>
                      <td className="px-4 py-3 text-right font-mono">{m.maxDiscountPercent}%</td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDateShort(m.lastLoginAt)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={m.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {m.role !== "owner" ? (
                          <button
                            type="button"
                            onClick={() => void toggleStatus(m)}
                            className="rounded border px-2.5 py-1 text-[11px] font-semibold"
                          >
                            {m.status === "active" ? "Deactivate" : "Activate"}
                          </button>
                        ) : (
                          <span className="text-slate-400">Owner</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === "users-new" && (
        <form
          onSubmit={handleCreateUser}
          className="max-w-xl rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs"
        >
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as "manager" | "salesman")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="salesman">Salesman</option>
                <option value="manager">Manager</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Max Discount Limit (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={newMaxDisc}
                onChange={(e) => setNewMaxDisc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
          <PasswordInput
            id="user-initial-password"
            name="password"
            label="Initial Password"
            helperText="At least 8 characters required."
            required
            value={password}
            onChange={setPassword}
            placeholder="Minimum 8 characters"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2.5 font-semibold text-white hover:bg-[#1E3A5F]"
          >
            <FiUserPlus className="h-4 w-4" />
            Add Team Member
          </button>
        </form>
      )}

      {mode === "users-roles" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <FiShield className="h-4 w-4 text-[#1D4ED8]" />
            <label className="font-semibold text-slate-700">
              Select Team Member to Customize Permissions:
            </label>
            <select
              value={selectedMemberId}
              onChange={(e) => {
                const mid = e.target.value;
                setSelectedMemberId(mid);
                const m = memberships.find((x) => x.id === mid);
                if (m) {
                  setEditPerms(m.permissions || []);
                  setEditMaxDisc(String(m.maxDiscountPercent));
                  setEditTarget(String(m.salesTarget));
                }
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 bg-white min-w-[260px]"
            >
              <option value="">Choose team member...</option>
              {memberships
                .filter((m) => m.role !== "owner")
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.role.toUpperCase()})
                  </option>
                ))}
            </select>
          </div>

          {selectedMemberId ? (
            <form onSubmit={saveMemberPermissions} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Max Discount (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={editMaxDisc}
                    onChange={(e) => setEditMaxDisc(e.target.value)}
                    className="w-full rounded border px-3 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Sales Target
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editTarget}
                    onChange={(e) => setEditTarget(e.target.value)}
                    className="w-full rounded border px-3 py-1.5 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {allPerms.map((p) => {
                  const checked = editPerms.includes(p.key);
                  return (
                    <label
                      key={p.key}
                      className="flex items-start gap-2 rounded-lg border border-slate-200 p-2.5 cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setEditPerms([...editPerms, p.key]);
                          } else {
                            setEditPerms(editPerms.filter((x) => x !== p.key));
                          }
                        }}
                        className="mt-0.5"
                      />
                      <div>
                        <p className="font-semibold text-slate-900">{p.label}</p>
                        <p className="text-[10px] text-slate-500">
                          {p.group} · {p.key}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              <button
                type="submit"
                className="rounded-lg bg-[#0F294A] px-5 py-2 font-semibold text-white"
              >
                Save Granular Permissions
              </button>
            </form>
          ) : null}
        </div>
      )}

      {isLogs && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <FiSearch
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Filter logs by user, reference, or action..."
                aria-label="Filter audit logs by user, reference, or action"
                className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
            </div>
            {q ? (
              <button
                type="button"
                onClick={() => setQ("")}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Reset
              </button>
            ) : null}
          </div>
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Timestamp</th>
                    <th className="px-4 py-3 font-semibold">Actor</th>
                    <th className="px-4 py-3 font-semibold">Action / Event</th>
                    <th className="px-4 py-3 font-semibold">Details / Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <SkeletonTableRows columns={4} rows={5} />
                  ) : logs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                        No audit logs found.
                      </td>
                    </tr>
                  ) : (
                    logs.map((l, idx) => (
                      <tr key={String(l.id ?? idx)}>
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                          {formatDateTime(String(l.timestamp))}
                        </td>
                        <td className="px-4 py-3 font-medium">
                          {String(l.actorEmail ?? l.actor ?? "System")}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold text-[#0F294A]">
                          {String(l.action ?? "")}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {mode === "logs-transactions"
                            ? `${String(l.category)} · ${String(l.reference)} · ${String(
                                l.amountOrQty
                              )} — ${String(l.description)}`
                            : `${String(l.resourceType)} (${String(l.resourceId)})`}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
