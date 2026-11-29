import type { Metadata } from "next";
import OrderVerificationClient from "@/components/public/OrderVerificationClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verify Wholesale Order | INVENTOVEN",
  description: "Review wholesale order breakdown and submit digital shop owner approval.",
  robots: { index: false, follow: false },
};

export default async function PublicOrderVerificationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <OrderVerificationClient token={token} />;
}
