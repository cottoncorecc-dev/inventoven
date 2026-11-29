import mongoose, { type ClientSession } from "mongoose";
import type { VerifiedCustomerContext } from "@/lib/auth/guards";
import { ActivityLog } from "@/models/ActivityLog";
import { ExpenseCategory } from "@/models/ExpenseCategory";
import { Unit } from "@/models/Unit";
import type { BusinessPermission, BusinessRole } from "@/types";

export const ALL_BUSINESS_PERMISSIONS: {
  key: BusinessPermission;
  label: string;
  group: string;
}[] = [
  { key: "inventory.read", label: "View Products & Stock", group: "Inventory" },
  { key: "inventory.write", label: "Manage Products, Categories & Adjustments", group: "Inventory" },
  { key: "batches.override", label: "Override FIFO Batch Allocation", group: "Inventory" },
  { key: "purchases.read", label: "View Suppliers & Purchases", group: "Purchases" },
  { key: "purchases.write", label: "Create Purchases & Supplier Payments", group: "Purchases" },
  { key: "sales.read", label: "View Sales Orders & Invoices", group: "Sales" },
  { key: "sales.create", label: "Create Sales Orders", group: "Sales" },
  { key: "sales.confirm", label: "Confirm Orders & Generate Invoices", group: "Sales" },
  { key: "sales.dispatch", label: "Dispatch & Complete Orders", group: "Sales" },
  { key: "pos.use", label: "Use Salesman POS", group: "POS" },
  { key: "customers.read", label: "View Customers & Ledgers", group: "Customers" },
  { key: "customers.write", label: "Create/Edit Customers & Collect Payments", group: "Customers" },
  { key: "returns.create", label: "Submit Sales Returns", group: "Returns" },
  { key: "returns.approve", label: "Approve or Reject Sales Returns", group: "Returns" },
  { key: "accounts.read", label: "View Accounts & Transactions", group: "Accounts" },
  { key: "accounts.write", label: "Record Expenses & Financial Reversals", group: "Accounts" },
  { key: "reports.read", label: "View & Export Reports", group: "Reports" },
  { key: "users.manage", label: "Manage Users & Roles", group: "Administration" },
  { key: "settings.manage", label: "Manage Business Settings & Backups", group: "Administration" },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<BusinessRole, BusinessPermission[]> = {
  owner: ALL_BUSINESS_PERMISSIONS.map((p) => p.key),
  manager: [
    "inventory.read",
    "inventory.write",
    "batches.override",
    "purchases.read",
    "purchases.write",
    "sales.read",
    "sales.create",
    "sales.confirm",
    "sales.dispatch",
    "pos.use",
    "customers.read",
    "customers.write",
    "returns.create",
    "returns.approve",
    "accounts.read",
    "accounts.write",
    "reports.read",
  ],
  salesman: [
    "inventory.read",
    "sales.read",
    "sales.create",
    "pos.use",
    "customers.read",
    "customers.write",
    "returns.create",
  ],
};

export function resolveEffectivePermissions(
  role: BusinessRole,
  storedPermissions?: string[]
): Set<string> {
  if (role === "owner") {
    return new Set(ALL_BUSINESS_PERMISSIONS.map((p) => p.key));
  }
  if (storedPermissions && storedPermissions.length > 0 && !storedPermissions.includes("*")) {
    return new Set(storedPermissions);
  }
  return new Set(DEFAULT_ROLE_PERMISSIONS[role]);
}

export function hasPermission(
  role: BusinessRole,
  storedPermissions: string[] | undefined,
  required: BusinessPermission
): boolean {
  if (role === "owner") return true;
  const effective = resolveEffectivePermissions(role, storedPermissions);
  return effective.has(required);
}

export function hasApiPermission(
  ctx: {
    membership: { role: BusinessRole; permissions?: string[] };
  },
  required: BusinessPermission
): boolean {
  return hasPermission(ctx.membership.role, ctx.membership.permissions, required);
}

export function hasServerPagePermission(
  ctx: VerifiedCustomerContext,
  required: BusinessPermission
): boolean {
  return ctx.businessRole === "owner" || DEFAULT_ROLE_PERMISSIONS[ctx.businessRole].includes(required);
}

const DEFAULT_UNITS = [
  { name: "Piece", shortName: "pcs", allowDecimals: false },
  { name: "Pack", shortName: "pack", allowDecimals: false },
  { name: "Box", shortName: "box", allowDecimals: false },
  { name: "Carton", shortName: "ctn", allowDecimals: false },
  { name: "Kilogram", shortName: "kg", allowDecimals: true },
  { name: "Gram", shortName: "g", allowDecimals: true },
  { name: "Litre", shortName: "L", allowDecimals: true },
];

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: "Rent & Warehouse", description: "Godown and office lease costs" },
  { name: "Utilities & Internet", description: "Electricity, water, gas, internet" },
  { name: "Freight & Delivery", description: "Transport, fuel, and logistics" },
  { name: "Salaries & Wages", description: "Staff payroll and commissions" },
  { name: "Packaging & Supplies", description: "Cartons, tape, labels, printing" },
  { name: "Office & Miscellaneous", description: "General administrative expenses" },
];

export async function ensureDefaultBusinessCatalog(
  businessId: mongoose.Types.ObjectId | string
): Promise<void> {
  const unitCount = await Unit.countDocuments({ businessId });
  if (unitCount === 0) {
    await Unit.insertMany(
      DEFAULT_UNITS.map((u) => ({
        businessId,
        ...u,
        isActive: true,
      })),
      { ordered: false }
    ).catch(() => undefined);
  }

  const expCatCount = await ExpenseCategory.countDocuments({ businessId });
  if (expCatCount === 0) {
    await ExpenseCategory.insertMany(
      DEFAULT_EXPENSE_CATEGORIES.map((c) => ({
        businessId,
        ...c,
        isActive: true,
      })),
      { ordered: false }
    ).catch(() => undefined);
  }
}

export async function logBusinessActivity(params: {
  businessId: mongoose.Types.ObjectId | string;
  actorUserId?: mongoose.Types.ObjectId | string;
  actorEmail: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  session?: ClientSession;
}) {
  await ActivityLog.create(
    [
      {
        scope: "business",
        businessId: params.businessId,
        actorUserId: params.actorUserId,
        actorEmail: params.actorEmail,
        action: params.action,
        resourceType: params.resourceType,
        resourceId: params.resourceId,
        details: params.details,
      },
    ],
    params.session ? { session: params.session } : undefined
  );
}
