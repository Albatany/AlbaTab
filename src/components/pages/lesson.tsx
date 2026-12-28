"use client";

import { Pixel } from "@/components/brand/pixel";
import { flow } from "@/components/ui/motion";
import { ChargesEditor, chargesSummary, Fold } from "@/components/workspace/charges";
import type { EditorProps } from "@/components/workspace/editor";
import { ModeEditor } from "@/components/workspace/mode-editor";
import { SettleEditor } from "@/components/workspace/settle";
import type { Guide } from "@/content/tutorial";
import { computeBill } from "@/lib/calculator/compute";
import { getDict, type Locale } from "@/lib/i18n";
import { Hand, PlayButton, useFilm } from "./film";
import { OpenBill } from "./open-bill";
import { Outcome } from "./outcome";
import f from "./film.module.css";
import s from "./pages.module.css";

/** A lesson people can touch: the calculator's own editor on an example, with the split below it. */
export function Lesson({ guide, locale }: { guide: Guide; locale: Locale }) {
  const { id } = guide;
  const t = getDict(locale);
  const { stage, bill, own, update, frame, play, stop, onFocus } = useFilm<HTMLDivElement>(
    id,
    locale,
  );
  const editor: EditorProps = { bill, result: computeBill(bill), t, update };

  return (
    <section id={id} className={s.lesson}>
      <div className={s.prose}>
        <h2>
          <Pixel name={id} />
          {guide.title}
        </h2>
        <p>{guide.lead}</p>
        <ol className={f.steps} data-playing={frame && ""}>
          {guide.steps.map((step, i) => (
            <li key={step} data-now={frame?.step === i || undefined}>
              {step}
            </li>
          ))}
        </ol>
      </div>

      <div
        ref={stage}
        className={`${s.demo} ${f.stage}`}
        role="group"
        aria-label={guide.scenario}
        aria-busy={frame ? true : undefined}
      >
        <header>
          <h3>{guide.scenario}</h3>
          <p>{guide.note}</p>
          <PlayButton t={t} frame={frame} play={play} stop={stop} />
        </header>

        <div ref={flow} className={s.demoEditor} data-part onFocus={onFocus}>
          {id !== "discount" && <ModeEditor {...editor} />}
          {id === "items" && (
            <Fold
              icon={<Pixel name="charges" />}
              heading="h4"
              title={t.charges.title}
              value={chargesSummary(editor)}
            >
              <ChargesEditor {...editor} />
            </Fold>
          )}
          {id === "settle" && <SettleEditor {...editor} />}
          {id === "discount" && <ChargesEditor {...editor} />}
        </div>

        <div className={s.demoResult} data-part>
          <Outcome bill={bill} result={editor.result} t={t} />
          <OpenBill bill={own} locale={locale} label={t.load.use} loaded={t.load.loaded} primary />
        </div>
        {frame && <Hand {...frame} />}
      </div>
    </section>
  );
}
