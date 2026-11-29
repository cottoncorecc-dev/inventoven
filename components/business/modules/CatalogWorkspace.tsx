"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import {
  ModuleHeader,
  QuickLinkBar,
  StatusBadge,
} from "@/components/business/modules/ui-helpers";
import { useToast } from "@/components/ui/ToastProvider";

interface CategoryItem {
  id: string;
  name: string;
  code?: string;
  description?: string;
  isActive: boolean;
}
interface BrandItem {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
}
interface UnitItem {
  id: string;
  name: string;
  shortName: string;
  allowDecimals: boolean;
  isActive: boolean;
}
interface ConversionItem {
  id: string;
  fromUnitId: string;
  toUnitId: string;
  fromUnitName: string;
  toUnitName: string;
  factor: number;
}

const LINKS = [
  { label: "Products", href: "/app/inventory/products" },
  { label: "Categories", href: "/app/inventory/categories" },
  { label: "Brands", href: "/app/inventory/brands" },
  { label: "Units", href: "/app/inventory/units" },
  { label: "Stock Overview", href: "/app/inventory/stock-overview" },
  { label: "Batch Inventory", href: "/app/inventory/batches" },
];

export default function CatalogWorkspace({
  mode,
}: {
  mode: "categories" | "brands" | "units";
}) {
  const { addToast } = useToast();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [brands, setBrands] = useState<BrandItem[]>([]);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [conversions, setConversions] = useState<ConversionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [codeOrShort, setCodeOrShort] = useState("");
  const [desc, setDesc] = useState("");
  const [allowDecimals, setAllowDecimals] = useState(false);

  const [convFrom, setConvFrom] = useState("");
  const [convTo, setConvTo] = useState("");
  const [convFactor, setConvFactor] = useState("12");

  const [reassignTarget, setReassignTarget] = useState<string>("");
  const [deleteCandidateId, setDeleteCandidateId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/app/catalog");
      if (res.ok) {
        const j = await res.json();
        setCategories(j.categories || []);
        setBrands(j.brands || []);
        setUnits(j.units || []);
        setConversions(j.conversions || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const entity =
      mode === "categories" ? "category" : mode === "brands" ? "brand" : "unit";
    const payload =
      entity === "category"
        ? { entity, name, code: codeOrShort, description: desc }
        : entity === "brand"
        ? { entity, name, description: desc }
        : { entity, name, shortName: codeOrShort, allowDecimals };

    const res = await fetch("/api/app/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Failed", message: json.error });
    } else {
      addToast({ type: "success", title: "Created successfully" });
      setName("");
      setCodeOrShort("");
      setDesc("");
      await loadData();
    }
  }

  async function handleCreateConversion(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/app/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "conversion",
        fromUnitId: convFrom,
        toUnitId: convTo,
        factor: Number(convFactor),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Conversion Error", message: json.error });
    } else {
      addToast({ type: "success", title: "Unit Conversion Added" });
      await loadData();
    }
  }

  async function toggleActive(
    entity: "category" | "brand" | "unit",
    id: string,
    currentActive: boolean
  ) {
    const res = await fetch("/api/app/catalog", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity, id, isActive: !currentActive }),
    });
    if (res.ok) {
      await loadData();
    }
  }

  async function handleDelete(
    entity: "category" | "brand" | "unit" | "conversion",
    id: string,
    reassignToId?: string
  ) {
    const qs = new URLSearchParams({ entity, id });
    if (reassignToId) qs.set("reassignToId", reassignToId);
    const res = await fetch(`/api/app/catalog?${qs.toString()}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok) {
      if (entity === "category" && res.status === 409) {
        setDeleteCandidateId(id);
      }
      addToast({ type: "warning", title: "Cannot Delete", message: json.error });
    } else {
      addToast({ type: "success", title: json.message || "Deleted" });
      setDeleteCandidateId(null);
      await loadData();
    }
  }

  const title =
    mode === "categories"
      ? "Product Categories"
      : mode === "brands"
      ? "Brands Directory"
      : "Units & Conversions";

  return (
    <div className="space-y-5">
      <ModuleHeader
        breadcrumbs={[
          { label: "Workspace", href: "/app/dashboard" },
          { label: "Products & Inventory" },
          { label: title },
        ]}
        title={title}
        subtitle="Configure standardized master attributes with dependency protection."
      />
      <QuickLinkBar links={LINKS} activeHref={`/app/inventory/${mode}`} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 h-fit text-xs"
        >
          <h2 className="font-display text-sm font-bold text-[#0F294A]">
            Add New {mode === "categories" ? "Category" : mode === "brands" ? "Brand" : "Unit"}
          </h2>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                mode === "categories"
                  ? "e.g. Beverages"
                  : mode === "brands"
                  ? "e.g. Nestle"
                  : "e.g. Carton"
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          {mode === "categories" || mode === "units" ? (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {mode === "units" ? "Short Name *" : "Category Code"}
              </label>
              <input
                required={mode === "units"}
                value={codeOrShort}
                onChange={(e) => setCodeOrShort(e.target.value)}
                placeholder={mode === "units" ? "ctn" : "BEV"}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
          ) : null}
          {mode === "units" ? (
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={allowDecimals}
                onChange={(e) => setAllowDecimals(e.target.checked)}
              />
              Allow decimal quantities (e.g. kg, litres)
            </label>
          ) : (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Description</label>
              <textarea
                rows={2}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          )}
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white hover:bg-[#1E3A5F]"
          >
            <FiPlus className="h-3.5 w-3.5" />
            Save
          </button>
        </form>

        {/* List */}
        <div className="lg:col-span-2 space-y-5">
          {deleteCandidateId ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs space-y-2">
              <p className="font-bold text-amber-950">
                Category has assigned products. Choose a target category to reassign before deleting:
              </p>
              <div className="flex flex-wrap gap-2">
                <select
                  value={reassignTarget}
                  onChange={(e) => setReassignTarget(e.target.value)}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5"
                >
                  <option value="">Select target category</option>
                  {categories
                    .filter((c) => c.id !== deleteCandidateId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!reassignTarget}
                  onClick={() =>
                    void handleDelete("category", deleteCandidateId, reassignTarget)
                  }
                  className="rounded-lg bg-red-700 px-3 py-1.5 font-semibold text-white disabled:opacity-50"
                >
                  Reassign &amp; Delete
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteCandidateId(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">
                    {mode === "units" ? "Short / Decimals" : "Code / Details"}
                  </th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                      Loading...
                    </td>
                  </tr>
                ) : mode === "categories" ? (
                  categories.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{c.name}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {c.code ? `${c.code} · ` : ""}
                        {c.description || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={c.isActive ? "active" : "inactive"} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => void toggleActive("category", c.id, c.isActive)}
                          className="text-[#1D4ED8] font-semibold hover:underline"
                        >
                          {c.isActive ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete("category", c.id)}
                          className="text-red-700 font-semibold hover:underline inline-flex items-center gap-0.5"
                        >
                          <FiTrash2 className="h-3 w-3" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                ) : mode === "brands" ? (
                  brands.map((b) => (
                    <tr key={b.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{b.name}</td>
                      <td className="px-4 py-3 text-slate-600">{b.description || "—"}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={b.isActive ? "active" : "inactive"} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => void toggleActive("brand", b.id, b.isActive)}
                          className="text-[#1D4ED8] font-semibold hover:underline"
                        >
                          {b.isActive ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete("brand", b.id)}
                          className="text-red-700 font-semibold hover:underline inline-flex items-center gap-0.5"
                        >
                          <FiTrash2 className="h-3 w-3" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  units.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{u.name}</td>
                      <td className="px-4 py-3 font-mono text-slate-600">
                        {u.shortName} · {u.allowDecimals ? "Decimals Allowed" : "Whole Units"}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={u.isActive ? "active" : "inactive"} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => void toggleActive("unit", u.id, u.isActive)}
                          className="text-[#1D4ED8] font-semibold hover:underline"
                        >
                          {u.isActive ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete("unit", u.id)}
                          className="text-red-700 font-semibold hover:underline inline-flex items-center gap-0.5"
                        >
                          <FiTrash2 className="h-3 w-3" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Unit Conversions Section */}
          {mode === "units" ? (
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 text-xs">
              <h3 className="font-display text-sm font-bold text-[#0F294A]">
                Unit Conversion Ratios (e.g., 1 Carton = 12 Pieces)
              </h3>
              <form
                onSubmit={handleCreateConversion}
                className="flex flex-wrap items-end gap-2"
              >
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">From Unit</label>
                  <select
                    required
                    value={convFrom}
                    onChange={(e) => setConvFrom(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
                  >
                    <option value="">Select</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Factor</label>
                  <input
                    type="number"
                    required
                    min="0.0001"
                    step="0.0001"
                    value={convFactor}
                    onChange={(e) => setConvFactor(e.target.value)}
                    className="w-24 rounded-lg border border-slate-300 px-3 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">To Unit</label>
                  <select
                    required
                    value={convTo}
                    onChange={(e) => setConvTo(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
                  >
                    <option value="">Select</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1D4ED8] px-4 py-1.5 font-semibold text-white"
                >
                  Add Conversion
                </button>
              </form>

              <ul className="divide-y divide-slate-100">
                {conversions.map((cv) => (
                  <li key={cv.id} className="py-2 flex items-center justify-between">
                    <span className="font-mono font-semibold text-slate-800">
                      1 {cv.fromUnitName} = {cv.factor} {cv.toUnitName}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDelete("conversion", cv.id)}
                      className="text-red-700 font-semibold hover:underline"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
