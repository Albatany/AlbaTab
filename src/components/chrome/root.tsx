import type { ReactNode } from "react";
import { fonts } from "@/app/fonts";
import { getDict, LANG_KEY, THEME_KEY, type Locale } from "@/lib/i18n";
import { STORAGE_KEY } from "@/lib/storage/bill-storage";
import { Footer } from "./footer";
import { Header } from "./header";
import s from "./chrome.module.css";

/**
 * Runs before the first paint: applies the saved theme, holds back the empty calculator when a
 * saved bill is about to replace it, and sends people who chose English to the English page.
 */
const boot = (locale: Locale) => `(function(){try{var d=document.documentElement,s=localStorage;
if(s.getItem("${THEME_KEY}")==="light")d.dataset.theme="light";
if(s.getItem("${STORAGE_KEY}"))d.dataset.saved="";${
  locale === "id"
    ? `
if(s.getItem("${LANG_KEY}")==="en"&&!/^\\/en(\\/|$)/.test(location.pathname))location.replace("/en"+location.pathname.replace(/\\/$/,"")+location.search+location.hash);`
    : ""
}}catch(e){}})()`;

/** The whole document. Each language has its own root layout so `lang` is right in the HTML. */
export function Root({ locale, children }: { locale: Locale; children: ReactNode }) {
  return (
    // React leaves the window out of a page change unless it is named here, see Page.
    <html
      lang={locale}
      data-theme="dark"
      className={fonts}
      style={{ viewTransitionName: "root" }}
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: boot(locale) }} />
        <a className={s.skip} href="#content">
          {getDict(locale).nav.skip}
        </a>
        <Header locale={locale} />
        <main id="content">{children}</main>
        <Footer locale={locale} />
      </body>
    </html>
  );
}
