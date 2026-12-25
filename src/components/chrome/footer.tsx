import Link from "next/link";
import { Seal } from "@/components/brand/seal";
import { getDict, localePath, type Locale } from "@/lib/i18n";
import s from "./chrome.module.css";

export function Footer({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  return (
    <footer className={s.footer}>
      <div className="shell">
        <Seal size="large" />
        <ul>
          <li>
            <Link href={localePath(locale, "/")}>{t.nav.calculator}</Link>
          </li>
          <li>
            <Link href={localePath(locale, "/tutorial")}>{t.nav.guide}</Link>
          </li>
          <li>
            <Link href={localePath(locale, "/faq")}>{t.nav.faq}</Link>
          </li>
        </ul>
        <p>{t.nav.footer}</p>
        <p>© Albatany 2026</p>
      </div>
    </footer>
  );
}
