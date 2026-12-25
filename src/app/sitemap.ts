import type { MetadataRoute } from "next";
import { LOCALES, localePath } from "@/lib/i18n";
import { PAGES, SITE } from "@/lib/seo/metadata";

export default function sitemap(): MetadataRoute.Sitemap {
  const url = (path: string) => new URL(path, SITE).href;
  return PAGES.flatMap((page) =>
    LOCALES.map((locale) => ({
      url: url(localePath(locale, page)),
      alternates: {
        languages: {
          id: url(page),
          en: url(localePath("en", page)),
          "x-default": url(page),
        },
      },
    })),
  );
}
