import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CompleteRegistrationClient } from "@/components/auth/CompleteRegistrationClient";
import { getServerSession } from "@/lib/auth/session";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { BusinessMembership } from "@/models/BusinessMembership";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Complete Business Setup",
};

export default async function CompleteRegistrationPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  if (session.systemRole === "saas_admin") {
    redirect("/saas-admin/dashboard");
  }

  if (isDatabaseConfigured()) {
    await connectDB();
    const existingCount = await BusinessMembership.countDocuments({
      userId: session.userId,
      status: "active",
    });
    if (existingCount > 1) {
      redirect("/select-workspace");
    }
    if (existingCount === 1) {
      redirect("/app/dashboard");
    }
  }

  return (
    <CompleteRegistrationClient
      userName={session.fullName}
      userEmail={session.email}
    />
  );
}
