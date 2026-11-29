import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/session";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { Business } from "@/models/Business";
import { BusinessMembership } from "@/models/BusinessMembership";
import { WorkspaceSelectorClient } from "@/components/auth/WorkspaceSelectorClient";

export const dynamic = "force-dynamic";

export default async function SelectWorkspacePage() {
  const session = await getServerSession();
  if (!session) redirect("/login");
  if (session.systemRole === "saas_admin") redirect("/saas-admin/dashboard");
  if (!isDatabaseConfigured()) redirect("/login");

  await connectDB();
  const memberships = await BusinessMembership.find({
    userId: session.userId,
    status: "active",
  }).lean();

  if (memberships.length === 0) {
    redirect("/complete-registration");
  }

  const businessIds = memberships.map((m) => m.businessId);
  const businesses = await Business.find({ _id: { $in: businessIds } }).lean();

  const items = memberships.map((m) => {
    const biz = businesses.find((b) => String(b._id) === String(m.businessId));
    return {
      businessId: String(m.businessId),
      businessName: biz?.name ?? "Business Workspace",
      status: biz?.status ?? "active",
      role: m.role,
    };
  });

  return (
    <WorkspaceSelectorClient
      workspaces={items}
      activeBusinessId={session.activeBusinessId}
    />
  );
}
