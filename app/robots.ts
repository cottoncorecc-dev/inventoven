import type { MetadataRoute } from "next";

function getBaseUrl(): string {
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && appUrl !== "MY_APP_URL" && /^https?:\/\//.test(appUrl)) {
    return appUrl.replace(/\/+$/, "");
  }
  return "https://inventoven.devntomsolutions.com";
}

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getBaseUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/features", "/pricing", "/about", "/contact", "/terms", "/privacy"],
        disallow: [
          "/app",
          "/saas-admin",
          "/api",
          "/verify-order",
          "/select-workspace",
          "/complete-registration",
          "/reset-password",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
