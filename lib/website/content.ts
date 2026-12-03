import { unstable_cache } from "next/cache";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import {
  WEBSITE_CONTENT_TAG,
} from "@/lib/website/content-defaults";
import { SystemSetting } from "@/models/SystemSetting";

export * from "@/lib/website/content-defaults";

const fetchRawWebsiteSetting = unstable_cache(
  async (key: string): Promise<unknown | null> => {
    if (!isDatabaseConfigured()) return null;
    try {
      await connectDB();
      const doc = await SystemSetting.findOne({ key }).lean();
      return doc?.value ?? null;
    } catch {
      return null;
    }
  },
  ["inventoven-website-cms-v1"],
  { revalidate: 60, tags: [WEBSITE_CONTENT_TAG] }
);

export async function getWebsiteSectionContent<T>(
  key: string,
  fallback: T
): Promise<T> {
  const value = await fetchRawWebsiteSetting(key);
  if (!value) return fallback;
  if (Array.isArray(fallback)) {
    return Array.isArray(value) ? (value as T) : fallback;
  }
  return { ...fallback, ...(value as Record<string, unknown>) };
}
