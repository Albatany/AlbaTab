import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo/metadata";

/** Shared receipts stay crawlable on purpose: a crawler has to open them to see their noindex. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
