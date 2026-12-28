import Link from "next/link";
import { Seal } from "@/components/brand/seal";
import { getDict, localePath, type Locale } from "@/lib/i18n";
import { Controls, NavLink } from "./nav";
import s from "./chrome.module.css";

export function Header({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  return (
    <header className={s.header}>
      <div className={`shell ${s.bar}`}>
        <Link href={localePath(locale, "/")} className={s.brand} transitionTypes={["back"]}>
          <Seal />
          <b>AlbaTab</b>
          <span>{t.nav.tagline}</span>
        </Link>
        <nav aria-label={t.nav.main}>
          <NavLink href={localePath(locale, "/tutorial")}>{t.nav.guide}</NavLink>
          <NavLink href={localePath(locale, "/faq")} wide>
            {t.nav.faq}
          </NavLink>
        </nav>
        <Controls locale={locale} />
      </div>
    </header>
  );
}
