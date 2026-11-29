import type { Metadata } from "next";
import React from "react";
import { PortalShell } from "@/components/shared/PortalShell";
import { BUSINESS_NAV } from "@/config/business-nav";
import { requireCustomerContext } from "@/lib/auth/guards";
import { BUSINESS_ROLE_LABELS } from "@/lib/permissions/business-rbac";
import type { SidebarNavGroup } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

function filterNavByRole(
  groups: SidebarNavGroup[],
  role: "owner" | "manager" | "salesman"
): SidebarNavGroup[] {
  return groups
    .filter(
      (g) => !g.allowedBusinessRoles || g.allowedBusinessRoles.includes(role)
    )
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (item) =>
          !item.allowedBusinessRoles || item.allowedBusinessRoles.includes(role)
      ),
    }))
    .filter((g) => g.items.length > 0);
}

export default async function BusinessAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireCustomerContext();
  const visibleNav = filterNavByRole(BUSINESS_NAV, ctx.businessRole);

  return (
    <PortalShell
      portalType="business"
      brandTitle={ctx.businessName}
      brandSubtitle="INVENTOVEN Workspace"
      navGroups={visibleNav}
      userName={ctx.session.fullName}
      userEmail={ctx.session.email}
      userRoleLabel={BUSINESS_ROLE_LABELS[ctx.businessRole]}
      trialNotice={{
        status: ctx.subscriptionStatus.status,
        isTrial: ctx.subscriptionStatus.isTrial,
        isExpired: ctx.subscriptionStatus.isExpired,
        daysRemaining: ctx.subscriptionStatus.daysRemaining,
      }}
    >
      {children}
    </PortalShell>
  );
}
