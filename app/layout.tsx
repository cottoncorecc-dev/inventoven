import type { Metadata } from "next";
import { JetBrains_Mono, Poppins } from "next/font/google";
import { ToastProvider } from "@/components/ui/ToastProvider";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const rawAppUrl = process.env.APP_URL?.trim();
const safeMetadataBaseUrl =
  rawAppUrl && rawAppUrl !== "MY_APP_URL" && /^https?:\/\//.test(rawAppUrl)
    ? rawAppUrl
    : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(safeMetadataBaseUrl),
  title: {
    default: "INVENTOVEN | Wholesale Inventory & Sales Management SaaS",
    template: "%s | INVENTOVEN",
  },
  description:
    "INVENTOVEN is a modern wholesale inventory and sales management SaaS platform developed by Devntom Solutions.",
  openGraph: {
    title: "INVENTOVEN | Wholesale Inventory & Sales Management SaaS",
    description:
      "INVENTOVEN is a modern wholesale inventory and sales management SaaS platform developed by Devntom Solutions.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "INVENTOVEN | Wholesale Inventory & Sales Management SaaS",
    description:
      "INVENTOVEN is a modern wholesale inventory and sales management SaaS platform developed by Devntom Solutions.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${poppins.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#F4F6F9] font-sans text-[#0F172A] antialiased selection:bg-[#1D4ED8]/15 selection:text-[#0F294A]">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
