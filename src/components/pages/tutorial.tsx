import Link from "next/link";
import u from "@/components/ui/ui.module.css";
import { tutorial } from "@/content/tutorial";
import { localePath, type Locale } from "@/lib/i18n";
import { breadcrumbs, howTo, JsonLd } from "@/lib/seo/json-ld";
import { Basics } from "./basics";
import { Lesson } from "./lesson";
import s from "./pages.module.css";

export function Tutorial({ locale }: { locale: Locale }) {
  const { title, lead, contents, basics, guides, end } = tutorial[locale];
  return (
    <div className={`shell ${s.page} ${s.guide}`}>
      <JsonLd nodes={[howTo(locale), breadcrumbs(locale, "/tutorial")]} />
      <header className={s.intro}>
        <h1>{title}</h1>
        <p>{lead}</p>
      </header>

      <nav className={s.contents} aria-label={contents}>
        <p>{contents}</p>
        <ol>
          {[basics, ...guides].map((section) => (
            <li key={section.id}>
              <a href={`#${section.id}`}>{section.title}</a>
            </li>
          ))}
        </ol>
      </nav>

      <div className={s.lessons}>
        <Basics locale={locale} basics={basics} />

        {guides.map((guide) => (
          <Lesson key={guide.id} locale={locale} guide={guide} />
        ))}

        <section className={s.end}>
          <h2>{end.title}</h2>
          <p>{end.text}</p>
          <div className={s.links}>
            <Link className={u.btn} href={localePath(locale, "/")}>
              {end.calculator}
            </Link>
            <Link className={u.btn} href={localePath(locale, "/faq")}>
              {end.faq}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
