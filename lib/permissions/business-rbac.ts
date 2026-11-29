import { BUSINESS_PAGE_REGISTRY } from "@/config/business-pages";
import type { BusinessRole } from "@/types";

export const BUSINESS_ROLE_LABELS: Record<BusinessRole, string> = {
  owner: "Business Owner / Admin",
  manager: "Manager",
  salesman: "Salesman",
};

export function canAccessBusinessSlug(
  role: BusinessRole,
  slug: string
): boolean {
  if (role === "owner") return true;
  if (!slug || slug === "" || slug === "dashboard") return true; // Overview /app/dashboard
  const spec = BUSINESS_PAGE_REGISTRY[slug];
  if (!spec) return false;
  return spec.allowedRoles.includes(role);
}

export function canAccessBusinessModule(
  role: BusinessRole,
  moduleKey: "users" | "billing" | "pos" | "inventory" | "purchases" | "reports"
): boolean {
  if (role === "owner") return true;
  if (role === "manager") {
    return moduleKey !== "users" && moduleKey !== "billing";
  }
  if (role === "salesman") {
    return moduleKey === "pos";
  }
  return false;
}
