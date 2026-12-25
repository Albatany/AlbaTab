import type { Question } from "@/content/faq";
import { tutorial } from "@/content/tutorial";
import { getDict, localePath, type Locale } from "@/lib/i18n";
import { describe, SITE, type Page } from "./metadata";

type Node = Record<string, unknown>;

const url = (locale: Locale, page: Page) => new URL(localePath(locale, page), SITE).href;
const creator = { "@type": "Organization", name: "Albatany" };

export function webApplication(locale: Locale): Node {
  const { mode } = getDict(locale);
  return {
    "@type": "WebApplication",
    "@id": `${SITE}/#app`,
    name: "AlbaTab",
    alternateName: "Albatany: Bill Splitter",
    url: url(locale, "/"),
    description: describe(locale, "/").description,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    isAccessibleForFree: true,
    inLanguage: ["id", "en"],
    featureList: Object.values(mode.names),
    image: `${SITE}/icons/icon-512.png`,
    offers: { "@type": "Offer", price: "0", priceCurrency: "IDR" },
    creator,
  };
}

export const webSite = (locale: Locale): Node => ({
  "@type": "WebSite",
  "@id": `${SITE}/#site`,
  name: "AlbaTab",
  alternateName: "Albatany: Bill Splitter",
  url: `${SITE}/`,
  inLanguage: locale,
  publisher: creator,
});

export function breadcrumbs(locale: Locale, page: Exclude<Page, "/">): Node {
  const { nav } = getDict(locale);
  const trail = [
    { name: "AlbaTab", item: url(locale, "/") },
    { name: page === "/faq" ? nav.faq : nav.guide, item: url(locale, page) },
  ];
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, i) => ({ "@type": "ListItem", position: i + 1, ...crumb })),
  };
}

export function howTo(locale: Locale): Node {
  const { title, lead, basics } = tutorial[locale];
  return {
    "@type": "HowTo",
    name: title,
    description: lead,
    inLanguage: locale,
    step: basics.steps.map((step, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      name: step.name,
      text: step.text,
      url: `${url(locale, "/tutorial")}#${basics.id}`,
    })),
  };
}

export const faqPage = (locale: Locale, questions: readonly Question[]): Node => ({
  "@type": "FAQPage",
  inLanguage: locale,
  mainEntity: questions.map(({ q, a }) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
});

export function JsonLd({ nodes }: { nodes: Node[] }) {
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": nodes });
  return (
    <script
      type="application/ld+json"
      // "<" is the only character that could end the script early.
      dangerouslySetInnerHTML={{ __html: json.replaceAll("<", "\\u003c") }}
    />
  );
}
