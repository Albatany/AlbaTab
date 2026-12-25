import type { Metadata, Viewport } from "next";
import { localePath, type Locale } from "@/lib/i18n";

export const SITE = "https://albatab.vercel.app";
export const PAGES = ["/", "/tutorial", "/faq"] as const;
export type Page = (typeof PAGES)[number];

interface Copy {
  title: string;
  description: string;
}

const COPY: Record<Locale, Record<Page, Copy> & { keywords: string[]; image: string }> = {
  id: {
    "/": {
      title: "Kalkulator Split Bill Online, Bagi Tagihan Restoran",
      description:
        "Bagi tagihan makan bareng sampai rupiah terakhir. Hitung PB1, service charge, dan diskon, lalu kirim hasilnya ke WhatsApp. Gratis, tanpa login.",
    },
    "/tutorial": {
      title: "Cara Split Bill: Beda Porsi, Traktir, dan Talangan",
      description:
        "Panduan split bill dengan contoh yang angkanya dapat diubah: per menu, persentase, bobot 2:1, traktir sebagian, talangan dua orang, dan promo diskon.",
    },
    "/faq": {
      title: "FAQ Split Bill: PB1, Service Charge, dan Pembulatan",
      description:
        "Mana yang dihitung dulu, PB1 atau service charge? Bagaimana membagi menu sharing? Berapa lama data tagihan disimpan? Jawabannya ada di sini.",
    },
    keywords: [
      "split bill online",
      "kalkulator split bill",
      "bagi tagihan restoran",
      "hitung patungan makan",
      "split bill PB1 service charge",
      "cara split bill beda porsi",
      "kalkulator patungan traktir sebagian",
      "bagi bon nongkrong WhatsApp",
      "AlbaTab",
    ],
    image: "AlbaTab, kalkulator split bill oleh Albatany",
  },
  en: {
    "/": {
      title: "Split Bill Calculator with Tax and Service",
      description:
        "Split a restaurant bill with service charge, PB1 tax and capped discounts, then send the result to WhatsApp. Free, with no account needed.",
    },
    "/tutorial": {
      title: "How to Split a Bill by Item, Weight or Partial Treat",
      description:
        "Learn to split a bill by item, percentage or weight, with a partial treat, two payers or a capped promo. Every example can be edited on the page.",
    },
    "/faq": {
      title: "Split Bill FAQ: Tax, Service Charge and Rounding",
      description:
        "Which comes first, PB1 tax or the service charge? How do you split shared dishes, and how long is a bill stored? Short answers with worked numbers.",
    },
    keywords: [
      "split bill online",
      "split bill calculator",
      "restaurant bill splitter Indonesia",
      "hangout bill splitter",
      "split bill with tax and service charge",
      "PB1 tax calculator",
      "split bill by item",
      "AlbaTab",
    ],
    image: "AlbaTab, a split bill calculator by Albatany",
  },
};

export const describe = (locale: Locale, page: Page) => COPY[locale][page];

/** Shared by every page of one language. */
export const siteMetadata: Metadata = {
  metadataBase: new URL(SITE),
  applicationName: "AlbaTab",
  title: { default: "AlbaTab", template: "%s | AlbaTab" },
  creator: "Albatany",
  publisher: "Albatany",
  category: "finance",
  appleWebApp: { capable: true, title: "AlbaTab", statusBarStyle: "black" },
  // Safari would turn account numbers and totals into phone links.
  formatDetection: { telephone: false, date: false, address: false, email: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

/** Title, description and preview card, for search results and for links pasted into a chat. */
export function social(locale: Locale, { title, description }: Copy, url?: string): Metadata {
  const base = locale === "en" ? "/en" : "";
  const size = { width: 1200, height: 630, alt: COPY[locale].image };
  return {
    title,
    description,
    openGraph: {
      type: "website",
      siteName: "AlbaTab",
      title,
      description,
      url,
      locale: locale === "en" ? "en_US" : "id_ID",
      alternateLocale: locale === "en" ? "id_ID" : "en_US",
      images: [{ url: `${base}/opengraph-image`, ...size }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: `${base}/twitter-image`, ...size }],
    },
  };
}

export const pageMetadata = (locale: Locale, page: Page): Metadata => ({
  ...social(locale, COPY[locale][page], localePath(locale, page)),
  // The title template of a layout skips the page right next to it, so the name is written out.
  title: { absolute: `${COPY[locale][page].title} | AlbaTab` },
  keywords: COPY[locale].keywords,
  alternates: {
    canonical: localePath(locale, page),
    languages: { id: page, en: localePath("en", page), "x-default": page },
  },
});
