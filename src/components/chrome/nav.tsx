"use client";

import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import u from "@/components/ui/ui.module.css";
import { getDict, LANG_KEY, localePath, THEME_KEY, type Locale } from "@/lib/i18n";
import flagEn from "./flag-gb.webp";
import flagId from "./flag-id.webp";
import { inOneStep } from "./one-step";
import s from "./chrome.module.css";

const BARS = { dark: "#0e0f0e", light: "#f8f5ee" };
type Theme = keyof typeof BARS;

/** Drawn three times as large as they are shown, so they stay sharp on a phone. */
const FLAGS = { en: flagEn, id: flagId };

/** Storage can be blocked. The choice then simply lasts until the page closes. */
function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

export function NavLink({
  href,
  wide,
  children,
}: {
  href: string;
  /** Leaves the header on narrow phones. The footer always has it. */
  wide?: boolean;
  children: ReactNode;
}) {
  const current = usePathname() === href;
  return (
    <Link
      href={href}
      className={s.link}
      data-wide={wide || undefined}
      aria-current={current ? "page" : undefined}
    >
      {children}
    </Link>
  );
}

const themeOf = () => (document.documentElement.dataset.theme as Theme) ?? "dark";

function watchTheme(changed: () => void) {
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

export function Controls({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const theme = useSyncExternalStore<Theme>(watchTheme, themeOf, () => "dark");
  const path = usePathname();
  const other: Locale = locale === "id" ? "en" : "id";
  // The 404 page has no address of its own, so its switch leads home.
  const bare = path === "/_not-found" ? "/" : locale === "en" ? path.slice(3) || "/" : path;

  function flip() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    inOneStep((page) => {
      page.theme = next;
    });
    remember(THEME_KEY, next);
  }

  return (
    <div className={s.controls}>
      {/* A shared receipt lives in the query string, so it has to travel along. */}
      <a
        href={localePath(other, bare)}
        lang={other}
        hrefLang={other}
        className={u.icon}
        aria-label={t.nav.otherLang}
        onClick={(event) => {
          remember(LANG_KEY, other);
          event.currentTarget.href = localePath(other, bare) + location.search + location.hash;
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={FLAGS[other].src}
          width={FLAGS[other].width / 3}
          height={FLAGS[other].height / 3}
          alt=""
          className={s.flag}
        />
      </a>
      <button
        type="button"
        className={u.icon}
        aria-label={theme === "dark" ? t.nav.toLight : t.nav.toDark}
        onClick={flip}
      >
        <Sun size={20} className={s.sun} />
        <Moon size={20} className={s.moon} />
      </button>
      <meta name="theme-color" content={BARS[theme]} />
    </div>
  );
}
