"use client";

import r from "@/components/receipt/receipt.module.css";
import { TotalField } from "@/components/workspace/amounts";
import { ServiceField, TaxField } from "@/components/workspace/charges";
import { PeopleEditor } from "@/components/workspace/people";
import type { Tutorial } from "@/content/tutorial";
import { computeBill } from "@/lib/calculator/compute";
import { getDict, type Locale } from "@/lib/i18n";
import { Hand, PlayButton, useFilm } from "./film";
import { OpenBill } from "./open-bill";
import { Outcome } from "./outcome";
import f from "./film.module.css";
import s from "./pages.module.css";

/** The four steps, each with the part of the calculator it is about. Together they work. */
export function Basics({ locale, basics }: { locale: Locale; basics: Tutorial["basics"] }) {
  const t = getDict(locale);
  const { stage, bill, own, update, frame, play, stop, onFocus } = useFilm("basics", locale);
  const editor = { bill, t, update };

  /** How far the receipt is out of its slot while the film runs. */
  const pulled = !frame || (frame.step === 3 && frame.hand !== "going");
  const out = pulled ? undefined : frame.step === 0 ? "names" : "stripes";

  const live = [
    <PeopleEditor key="people" {...editor} />,
    <TotalField key="total" {...editor} />,
    <div key="charges" className={s.lines}>
      <ServiceField {...editor} />
      <TaxField {...editor} />
    </div>,
    <div key="receipt" className={s.lines}>
      <div className={f.slot} data-part data-out={out}>
        <div className={`${r.paper} ${f.slip}`}>
          <Outcome bill={bill} result={computeBill(bill)} t={t} brief />
        </div>
      </div>
      <OpenBill bill={own} locale={locale} label={t.load.use} loaded={t.load.loaded} primary />
    </div>,
  ];

  return (
    <section
      ref={stage}
      id={basics.id}
      className={`${s.basics} ${f.stage}`}
      aria-busy={frame ? true : undefined}
    >
      <header className={f.head}>
        <h2>{basics.title}</h2>
        <PlayButton t={t} frame={frame} play={play} stop={stop} />
      </header>
      <ol className={f.steps} data-playing={frame && ""}>
        {basics.steps.map((step, i) => (
          <li key={step.name} data-now={frame?.step === i || undefined}>
            <h3>{step.name}</h3>
            <p>{step.text}</p>
            {/* The last step only shows the outcome, so using its button is not taking over. */}
            <div className={f.live} onFocus={i < 3 ? onFocus : undefined}>
              {live[i]}
            </div>
          </li>
        ))}
      </ol>
      {frame && <Hand {...frame} />}
    </section>
  );
}
