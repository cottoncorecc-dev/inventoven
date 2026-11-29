import type { Metadata } from "next";
import React from "react";
import { PortalShell } from "@/components/shared/PortalShell";
import { SAAS_ADMIN_NAV } from "@/config/saas-admin-nav";
import { requireSaasAdminContext } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function SaasAdminPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireSaasAdminContext();

  return (
    <PortalShell
      portalType="saas_admin"
      brandTitle="INVENTOVEN"
      brandSubtitle="SaaS Super Admin"
      navGroups={SAAS_ADMIN_NAV}
      userName={admin.adminName}
      userEmail={admin.adminEmail}
      userRoleLabel="Devntom Super Admin"
    >
      {children}
    </PortalShell>
  );
}
