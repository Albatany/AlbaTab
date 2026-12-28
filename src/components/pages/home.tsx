import Link from "next/link";
import type { CSSProperties } from "react";
import { Belang } from "@/components/brand/belang";
import { Pixel } from "@/components/brand/pixel";
import u from "@/components/ui/ui.module.css";
import { Workspace } from "@/components/workspace/workspace";
import { faq } from "@/content/faq";
import { home, WHY } from "@/content/home";
import { preset } from "@/content/presets";
import { createBill } from "@/lib/bill/state";
import { nameOf } from "@/lib/bill/summary";
import { computeBill } from "@/lib/calculator/compute";
import { formatMoney, formatNumber, FULL, mulDiv } from "@/lib/calculator/money";
import type { Mode } from "@/lib/calculator/types";
import { getDict, localePath, type Locale } from "@/lib/i18n";
import { JsonLd, webApplication, webSite } from "@/lib/seo/json-ld";
import { shortLinksEnabled } from "@/lib/share/short-link";
import s from "./pages.module.css";

const MODES: readonly Mode[] = ["equal", "items", "percent", "weight", "treat", "custom"];
const ASKED = ["urutan-pajak", "menu-bareng", "selisih-rupiah", "talangan", "penyimpanan"];

export function Home({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const { title, lead, why, modes, ask, guide } = home[locale];
  const guidePath = localePath(locale, "/tutorial");
  const faqPath = localePath(locale, "/faq");
  const questions = faq(locale, shortLinksEnabled)
    .topics.flatMap((topic) => topic.questions)
    .filter((question) => ASKED.includes(question.id));

  return (
    <>
      <JsonLd nodes={[webSite(locale), webApplication(locale)]} />
      <Workspace locale={locale} shortLinks={shortLinksEnabled}>
        <header>
          <h1>{title}</h1>
          <p>{lead}</p>
        </header>
      </Workspace>

      <div className="shell">
        <div className={s.after}>
          <section className={s.why}>
            <div className={s.prose}>
              <h2>
                <Pixel name="note" />
                {why.title}
              </h2>
              {why.text.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </div>
            <Comparison labels={why.table} caption={why.title} />
          </section>

          <section className={s.modes}>
            <div className={s.prose}>
              <h2>{modes.title}</h2>
              <p>{modes.lead}</p>
            </div>
            <ul>
              {MODES.map((mode) => (
                <li key={mode}>
                  <div>
                    <Pixel name={mode} />
                    <h3>
                      <Link href={`${guidePath}#${mode}`}>{t.mode.names[mode]}</Link>
                    </h3>
                    <p>{modes.when[mode]}</p>
                  </div>
                  <Split mode={mode} locale={locale} />
                </li>
              ))}
            </ul>
          </section>

          <section className={s.more}>
            <div className={s.prose}>
              <h2>
                <Pixel name="book" />
                {guide.title}
              </h2>
              <p>{guide.text}</p>
              <Link className={`${u.btn} ${s.button}`} href={guidePath}>
                {guide.link}
              </Link>
            </div>
            <div>
              <h2>
                <Pixel name="ask" />
                {ask.title}
              </h2>
              <ul>
                {questions.map((question) => (
                  <li key={question.id}>
                    <Link href={`${faqPath}#${question.id}`}>{question.q}</Link>
                  </li>
                ))}
                <li>
                  <Link href={faqPath}>{ask.all}</Link>
                </li>
              </ul>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

/** The guess and the receipt side by side, worked out by the same engine as the calculator. */
function Comparison({
  labels,
  caption,
}: {
  labels: (typeof home)["id"]["why"]["table"];
  caption: string;
}) {
  const { amount, service, tax } = WHY;
  const receipt = computeBill({ ...createBill(), amount, service, tax });
  const guess = mulDiv(amount, FULL + service + tax, FULL);
  const rows: [label: string, guess: number | null, receipt: number | null][] = [
    [labels.food, amount, amount],
    [labels.flat, guess - amount, null],
    [labels.service, null, receipt.service],
    [labels.tax, null, receipt.tax],
    [labels.total, guess, receipt.grandTotal],
  ];
  const cell = (value: number | null) => value !== null && formatMoney(value, "IDR");
  return (
    <table className={s.compare}>
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <td />
          <th scope="col">{labels.guess}</th>
          <th scope="col">{labels.receipt}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, left, right]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{cell(left)}</td>
            <td>{cell(right)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">{labels.gap}</th>
          <td>{cell(receipt.grandTotal - guess)}</td>
          <td />
        </tr>
      </tfoot>
    </table>
  );
}

/** One of the guide's examples as a stripe, with every share written under its own piece. */
function Split({ mode, locale }: { mode: Mode; locale: Locale }) {
  const t = getDict(locale);
  const bill = preset(mode, locale);
  const people = computeBill(bill).people.filter((person) => person.share > 0);
  return (
    <div className={s.split}>
      <Belang shares={people.map((person) => person.share)} />
      <ul style={{ "--cols": people.map((p) => `minmax(0, ${p.share}fr)`).join(" ") } as CSSProperties}>
        {people.map((person) => (
          <li key={person.id}>
            <span>{nameOf(bill, person.id, t)}</span>
            <span className="figure">{formatNumber(person.total, bill.currency)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
