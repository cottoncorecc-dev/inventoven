"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiDownload,
  FiEdit2,
  FiEye,
  FiPlus,
  FiSearch,
  FiUpload,
  FiX,
} from "react-icons/fi";
import {
  formatMoney,
  ModuleHeader,
  QuickLinkBar,
  SkeletonTableRows,
  StatusBadge,
} from "@/components/business/modules/ui-helpers";
import { useToast } from "@/components/ui/ToastProvider";
import { downloadCsvInBrowser, parseCsvRows } from "@/lib/utils/csv";

interface ProductRow {
  id: string;
  name: string;
  productCode: string;
  sku: string;
  barcode: string;
  categoryId: string;
  categoryName: string;
  brandId: string;
  brandName: string;
  unitId: string;
  unitName: string;
  description: string;
  defaultPurchaseCost: number;
  defaultSellingPrice: number;
  minStockLevel: number;
  imageUrl?: string;
  status: "active" | "inactive" | "archived";
  availableQty: number;
  reservedQty: number;
  damagedQty: number;
  inspectionQty: number;
  stockValue: number;
  batchCount: number;
}

interface CatalogOption {
  id: string;
  name: string;
  shortName?: string;
}

const INVENTORY_LINKS = [
  { label: "Products", href: "/app/inventory/products" },
  { label: "Categories", href: "/app/inventory/categories" },
  { label: "Brands", href: "/app/inventory/brands" },
  { label: "Units", href: "/app/inventory/units" },
  { label: "Stock Overview", href: "/app/inventory/stock-overview" },
  { label: "Batch Inventory", href: "/app/inventory/batches" },
  { label: "Adjustments", href: "/app/inventory/adjustments" },
  { label: "Damaged Stock", href: "/app/inventory/damaged" },
  { label: "Low Stock", href: "/app/inventory/low-stock" },
];

export default function ProductsWorkspace({ currency = "PKR" }: { currency?: string }) {
  const { addToast } = useToast();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<CatalogOption[]>([]);
  const [brands, setBrands] = useState<CatalogOption[]>([]);
  const [units, setUnits] = useState<CatalogOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [filterCat, setFilterCat] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [detailProduct, setDetailProduct] = useState<ProductRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [form, setForm] = useState({
    name: "",
    productCode: "",
    sku: "",
    barcode: "",
    categoryId: "",
    brandId: "",
    unitId: "",
    description: "",
    defaultPurchaseCost: "0",
    defaultSellingPrice: "0",
    minStockLevel: "10",
    openingStock: "0",
    imageUrl: "",
    status: "active" as "active" | "inactive" | "archived",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        fetch("/api/app/products?status=all"),
        fetch("/api/app/catalog"),
      ]);
      if (pRes.ok) {
        const pj = await pRes.json();
        setProducts(pj.products || []);
      }
      if (cRes.ok) {
        const cj = await cRes.json();
        setCategories(cj.categories || []);
        setBrands(cj.brands || []);
        setUnits(cj.units || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (filterCat && p.categoryId !== filterCat) return false;
      if (filterStatus !== "all" && p.status !== filterStatus) return false;
      if (filterStatus === "all" && p.status === "archived") return false;
      if (q.trim()) {
        const lq = q.toLowerCase();
        return (
          p.name.toLowerCase().includes(lq) ||
          p.sku.toLowerCase().includes(lq) ||
          p.productCode.toLowerCase().includes(lq) ||
          p.barcode.toLowerCase().includes(lq)
        );
      }
      return true;
    });
  }, [products, filterCat, filterStatus, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  function openCreate() {
    setEditing(null);
    setForm({
      name: "",
      productCode: "",
      sku: "",
      barcode: "",
      categoryId: categories[0]?.id ?? "",
      brandId: brands[0]?.id ?? "",
      unitId: units[0]?.id ?? "",
      description: "",
      defaultPurchaseCost: "0",
      defaultSellingPrice: "0",
      minStockLevel: "10",
      openingStock: "0",
      imageUrl: "",
      status: "active",
    });
    setShowForm(true);
  }

  function openEdit(p: ProductRow) {
    setEditing(p);
    setForm({
      name: p.name,
      productCode: p.productCode,
      sku: p.sku,
      barcode: p.barcode,
      categoryId: p.categoryId,
      brandId: p.brandId,
      unitId: p.unitId,
      description: p.description,
      defaultPurchaseCost: String(p.defaultPurchaseCost),
      defaultSellingPrice: String(p.defaultSellingPrice),
      minStockLevel: String(p.minStockLevel),
      openingStock: "0",
      imageUrl: p.imageUrl ?? "",
      status: p.status,
    });
    setShowForm(true);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("purpose", "product_images");
      fd.append("file", file);
      const res = await fetch("/api/app/uploads", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Upload Failed", message: json.error });
      } else {
        setForm((prev) => ({ ...prev, imageUrl: json.url || "" }));
        addToast({ type: "success", title: "Product image uploaded" });
      }
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/app/products", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editing
            ? {
                id: editing.id,
                name: form.name,
                productCode: form.productCode,
                sku: form.sku,
                barcode: form.barcode,
                categoryId: form.categoryId || undefined,
                brandId: form.brandId || undefined,
                unitId: form.unitId || undefined,
                description: form.description,
                defaultPurchaseCost: Number(form.defaultPurchaseCost),
                defaultSellingPrice: Number(form.defaultSellingPrice),
                minStockLevel: Number(form.minStockLevel),
                imageUrl: form.imageUrl || undefined,
                status: form.status,
              }
            : {
                ...form,
                categoryId: form.categoryId || undefined,
                brandId: form.brandId || undefined,
                unitId: form.unitId || undefined,
                defaultPurchaseCost: Number(form.defaultPurchaseCost),
                defaultSellingPrice: Number(form.defaultSellingPrice),
                minStockLevel: Number(form.minStockLevel),
                openingStock: Number(form.openingStock),
                imageUrl: form.imageUrl || undefined,
              }
        ),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Save Failed", message: json.error });
      } else {
        addToast({
          type: "success",
          title: editing ? "Product Updated" : "Product Created",
          message: json.message,
        });
        setShowForm(false);
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  }

  function handleExportCsv() {
    downloadCsvInBrowser(
      "inventoven-products.csv",
      [
        "Name",
        "ProductCode",
        "SKU",
        "Barcode",
        "Category",
        "Brand",
        "Unit",
        "PurchaseCost",
        "SellingPrice",
        "MinStockLevel",
        "AvailableStock",
        "StockValue",
        "Status",
      ],
      filtered.map((p) => [
        p.name,
        p.productCode,
        p.sku,
        p.barcode,
        p.categoryName,
        p.brandName,
        p.unitName,
        p.defaultPurchaseCost,
        p.defaultSellingPrice,
        p.minStockLevel,
        p.availableQty,
        p.stockValue,
        p.status,
      ])
    );
  }

  async function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCsvRows(text);
    if (rows.length < 2) {
      addToast({ type: "error", title: "Invalid CSV", message: "No product rows found." });
      return;
    }
    const headers = rows[0].map((h) => h.toLowerCase().trim());
    const idx = (k: string) => headers.indexOf(k);
    const bulkItems = rows.slice(1).map((r) => ({
      name: r[idx("name")] ?? r[0] ?? "",
      productCode: idx("productcode") >= 0 ? r[idx("productcode")] : undefined,
      sku: idx("sku") >= 0 ? r[idx("sku")] : undefined,
      barcode: idx("barcode") >= 0 ? r[idx("barcode")] : undefined,
      defaultPurchaseCost:
        idx("purchasecost") >= 0 ? Number(r[idx("purchasecost")] || 0) : 0,
      defaultSellingPrice:
        idx("sellingprice") >= 0 ? Number(r[idx("sellingprice")] || 0) : 0,
      minStockLevel: idx("minstocklevel") >= 0 ? Number(r[idx("minstocklevel")] || 10) : 10,
      openingStock: idx("openingstock") >= 0 ? Number(r[idx("openingstock")] || 0) : 0,
    }));

    const res = await fetch("/api/app/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bulkItems }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Import Failed", message: json.error });
    } else {
      addToast({
        type: json.errors?.length ? "warning" : "success",
        title: json.message,
        message: json.errors?.length ? `${json.errors.length} row(s) skipped.` : undefined,
      });
      await loadData();
    }
    e.target.value = "";
  }

  return (
    <div className="space-y-5">
      <ModuleHeader
        breadcrumbs={[
          { label: "Workspace", href: "/app/dashboard" },
          { label: "Products & Inventory" },
          { label: "Products" },
        ]}
        title="Wholesale Product Catalog"
        subtitle="Manage SKUs, barcodes, pricing, minimum stock thresholds, and batch-backed live quantities."
        actions={
          <>
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
              <FiUpload className="h-3.5 w-3.5" />
              Import CSV
              <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
            </label>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FiDownload className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A5F]"
            >
              <FiPlus className="h-3.5 w-3.5" />
              Add Product
            </button>
          </>
        }
      />

      <QuickLinkBar links={INVENTORY_LINKS} activeHref="/app/inventory/products" />

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search products"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search by product name, SKU, code, or barcode..."
            className="h-9 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-xs focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter by category"
          value={filterCat}
          onChange={(e) => {
            setFilterCat(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-slate-300 px-3 text-xs bg-white"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by product status"
          value={filterStatus}
          onChange={(e) => {
            setFilterStatus(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-slate-300 px-3 text-xs bg-white"
        >
          <option value="all">Active &amp; Inactive</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
          <option value="archived">Archived</option>
        </select>
        {(q || filterCat || filterStatus !== "all") ? (
          <button
            type="button"
            onClick={() => {
              setQ("");
              setFilterCat("");
              setFilterStatus("all");
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        ) : null}
      </div>

      {/* Product Form Modal */}
      {showForm ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing ? `Edit Product — ${editing.name}` : "Add New Wholesale Product"}
          onKeyDown={(e) => {
            if (e.key === "Escape") setShowForm(false);
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowForm(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-md">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-lg font-bold text-[#0F294A]">
                {editing ? `Edit Product — ${editing.name}` : "Add New Wholesale Product"}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                title="Close modal (Esc)"
                aria-label="Close product form"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <FiX className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Product Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Product Code (auto if blank)
                </label>
                <input
                  value={form.productCode}
                  onChange={(e) => setForm({ ...form, productCode: e.target.value })}
                  placeholder="PRD-0001"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  SKU (auto if blank)
                </label>
                <input
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  placeholder="SKU-0001"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Barcode</label>
                <input
                  value={form.barcode}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="">None</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Brand</label>
                <select
                  value={form.brandId}
                  onChange={(e) => setForm({ ...form, brandId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="">None</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Unit</label>
                <select
                  value={form.unitId}
                  onChange={(e) => setForm({ ...form, unitId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="">Select Unit</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.shortName})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Default Purchase Cost ({currency})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.defaultPurchaseCost}
                  onChange={(e) => setForm({ ...form, defaultPurchaseCost: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Default Selling Price ({currency})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.defaultSellingPrice}
                  onChange={(e) => setForm({ ...form, defaultSellingPrice: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Min Stock Alert Level
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form.minStockLevel}
                  onChange={(e) => setForm({ ...form, minStockLevel: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              {!editing ? (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Opening Stock (creates initial batch)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.openingStock}
                    onChange={(e) => setForm({ ...form, openingStock: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as "active" | "inactive" | "archived",
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  Product Image (Cloudinary)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {form.imageUrl ? (
                    <img
                      src={form.imageUrl}
                      alt={form.name || "Product preview"}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 rounded-lg border border-slate-200 object-cover"
                    />
                  ) : null}
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <FiUpload className="h-3.5 w-3.5" />
                    <span>{uploadingImage ? "Uploading..." : "Upload Image"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageUpload}
                      disabled={uploadingImage}
                      className="hidden"
                    />
                  </label>
                  {form.imageUrl ? (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, imageUrl: "" })}
                      className="text-red-700 hover:underline"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0F294A] px-5 py-2 font-semibold text-white hover:bg-[#1E3A5F] disabled:opacity-60"
                >
                  {saving ? "Saving..." : editing ? "Save Changes" : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Product Detail Drawer */}
      {detailProduct ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Product details for ${detailProduct.name}`}
          onKeyDown={(e) => {
            if (e.key === "Escape") setDetailProduct(null);
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailProduct(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-md">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F294A]">
                  {detailProduct.name}
                </h3>
                <p className="font-mono text-xs text-slate-500">
                  {detailProduct.productCode} · SKU: {detailProduct.sku}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                title="Close modal (Esc)"
                aria-label="Close product details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <FiX className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-slate-500">Available Stock</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#0F294A]">
                  {detailProduct.availableQty}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-slate-500">FIFO Valuation</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#0F294A]">
                  {formatMoney(detailProduct.stockValue, currency)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-slate-500">Category / Brand</p>
                <p className="mt-1 font-semibold">
                  {detailProduct.categoryName} / {detailProduct.brandName}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-slate-500">Unit / Batches</p>
                <p className="mt-1 font-semibold">
                  {detailProduct.unitName} ({detailProduct.batchCount} batch)
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-slate-500">Damaged / Inspection</p>
                <p className="mt-1 font-mono font-semibold">
                  {detailProduct.damagedQty} / {detailProduct.inspectionQty}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-slate-500">Default Prices (Cost / Sell)</p>
                <p className="mt-1 font-mono font-semibold">
                  {formatMoney(detailProduct.defaultPurchaseCost, currency)} /{" "}
                  {formatMoney(detailProduct.defaultSellingPrice, currency)}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">SKU / Barcode</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold text-right">Sell Price</th>
                <th className="px-4 py-3 font-semibold text-right">Stock</th>
                <th className="px-4 py-3 font-semibold text-right">Stock Value</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <SkeletonTableRows columns={8} rows={5} />
              ) : paged.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No products match your filter. Click &ldquo;Add Product&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                paged.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {p.brandName !== "—" ? `${p.brandName} · ` : ""}
                        {p.unitName}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      <p className="font-semibold text-slate-800">{p.sku}</p>
                      {p.barcode ? <p className="text-slate-500">{p.barcode}</p> : null}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{p.categoryName}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {formatMoney(p.defaultSellingPrice, currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      <span
                        className={`font-bold ${
                          p.availableQty <= 0
                            ? "text-red-700"
                            : p.availableQty <= p.minStockLevel
                            ? "text-amber-700"
                            : "text-slate-900"
                        }`}
                      >
                        {p.availableQty}
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        min {p.minStockLevel}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      {formatMoney(p.stockValue, currency)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => setDetailProduct(p)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <FiEye className="h-3 w-3" />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-blue-50"
                      >
                        <FiEdit2 className="h-3 w-3" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <span>
            Showing {paged.length} of {filtered.length} product(s)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 disabled:opacity-40"
            >
              Prev
            </button>
            <span>
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
