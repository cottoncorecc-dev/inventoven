import { redirect } from "next/navigation";

export default function BusinessAppRootRedirect() {
  redirect("/app/dashboard");
}
