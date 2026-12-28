"use client";

import { ChevronDown, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Pixel, type Drawing } from "@/components/brand/pixel";
import { flow } from "@/components/ui/motion";
import u from "@/components/ui/ui.module.css";
import type { Question, Topic } from "@/content/faq";
import { getDict, localePath, type Locale } from "@/lib/i18n";
import s from "./pages.module.css";

const DRAWINGS: Record<string, Drawing> = {
  data: "lock",
  pajak: "charges",
  cara: "equal",
  pembulatan: "coins",
  berbagi: "phone",
};

const letters = (text: string) => text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "");

/** Every answer is in the HTML. Searching only hides the ones that do not match. */
export function FaqList({ topics, locale }: { topics: Topic[]; locale: Locale }) {
  const t = getDict(locale);
  const [query, setQuery] = useState("");
  const words = letters(query).split(/\s+/).filter(Boolean);
  const matches = ({ q, a }: Question) => {
    const text = letters(`${q} ${a}`);
    return words.every((word) => text.includes(word));
  };
  const shown = topics.map((topic) => topic.questions.filter(matches).map((q) => q.id));
  const count = shown.flat().length;

  useEffect(() => {
    // A link to one question opens it.
    function reveal() {
      const target = document.getElementById(location.hash.slice(1));
      if (!(target instanceof HTMLDetailsElement)) return;
      target.open = true;
      target.scrollIntoView();
    }
    reveal();
    addEventListener("hashchange", reveal);
    return () => removeEventListener("hashchange", reveal);
  }, []);

  return (
    <>
      <div className={s.faqSide}>
        <label className={u.field}>
          <span className={u.label}>{t.faq.search}</span>
          <span className={`${u.box} ${s.search}`}>
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              autoComplete="off"
              enterKeyHint="search"
              placeholder={t.faq.example}
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
            />
          </span>
        </label>
        <p role="status" className={u.help}>
          {words.length > 0 && (count ? t.faq.found(count) : t.faq.none)}
        </p>
        <nav aria-label={t.faq.topics}>
          <ul>
            {topics.map((topic, i) => (
              <li key={topic.id} hidden={!shown[i].length}>
                <a href={`#${topic.id}`}>{topic.title}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div ref={flow} className={s.topics}>
        {topics.map((topic, i) => (
          <section key={topic.id} ref={flow} id={topic.id} hidden={!shown[i].length}>
            <h2>
              <Pixel name={DRAWINGS[topic.id]} />
              {topic.title}
            </h2>
            {topic.questions.map((question) => (
              <details key={question.id} id={question.id} hidden={!shown[i].includes(question.id)}>
                <summary>
                  <h3>{question.q}</h3>
                  <ChevronDown size={18} aria-hidden="true" />
                </summary>
                <p>{question.a}</p>
                {question.guide && (
                  <p>
                    <Link href={`${localePath(locale, "/tutorial")}#${question.guide}`}>
                      {t.faq.guide}
                    </Link>
                  </p>
                )}
              </details>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
