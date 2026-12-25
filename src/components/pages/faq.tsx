import { faq } from "@/content/faq";
import type { Locale } from "@/lib/i18n";
import { breadcrumbs, faqPage, JsonLd } from "@/lib/seo/json-ld";
import { shortLinksEnabled } from "@/lib/share/short-link";
import { FaqList } from "./faq-list";
import s from "./pages.module.css";

export function Faq({ locale }: { locale: Locale }) {
  const { title, lead, topics } = faq(locale, shortLinksEnabled);
  const questions = topics.flatMap((topic) => topic.questions);
  return (
    <div className={`shell ${s.page} ${s.faq}`}>
      <JsonLd nodes={[faqPage(locale, questions), breadcrumbs(locale, "/faq")]} />
      <header className={s.intro}>
        <h1>{title}</h1>
        <p>{lead}</p>
      </header>
      <FaqList topics={topics} locale={locale} />
    </div>
  );
}
