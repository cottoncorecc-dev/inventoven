import { redirect } from "next/navigation";

export default function SaasAdminRootRedirect() {
  redirect("/saas-admin/dashboard");
}
