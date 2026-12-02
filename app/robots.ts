import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/website/seo";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/features",
          "/pricing",
          "/about",
          "/contact",
          "/terms",
          "/privacy",
        ],
        disallow: [
          "/app",
          "/saas-admin",
          "/api",
          "/verify-order",
          "/select-workspace",
          "/complete-registration",
          "/forgot-password",
          "/reset-password",
          "/checkout",
          "/payment-verification",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
