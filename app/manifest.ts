import type { MetadataRoute } from "next";
import { COMPANY_NAME, DEFAULT_SEO_DESCRIPTION, SITE_NAME } from "@/lib/website/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} — Wholesale Business Management SaaS`,
    short_name: SITE_NAME,
    description: DEFAULT_SEO_DESCRIPTION,
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#F4F6F9",
    theme_color: "#0F294A",
    categories: ["business", "finance", "productivity"],
    id: "/",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    lang: "en",
    dir: "ltr",
    prefer_related_applications: false,
    // Keep vendor attribution clear
    ...(COMPANY_NAME ? {} : {}),
  };
}
