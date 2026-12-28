"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { Pixel } from "@/components/brand/pixel";
import { flow, slide } from "@/components/ui/motion";
import u from "@/components/ui/ui.module.css";
import { setMode } from "@/lib/bill/state";
import type { Mode } from "@/lib/calculator/types";
import { localePath, type Locale } from "@/lib/i18n";
import type { EditorProps } from "./editor";
import s from "./workspace.module.css";

const BASIC: readonly Mode[] = ["equal", "items"];
const ADVANCED: readonly Mode[] = ["percent", "weight", "treat", "custom"];

/** Two everyday modes up front. The other four wait behind one button with a sentence each. */
export function ModePicker({
  bill,
  t,
  update,
  locale,
}: Omit<EditorProps, "result"> & { locale: Locale }) {
  const panel = useId();
  const [open, setOpen] = useState(false);
  const advanced = ADVANCED.includes(bill.mode);

  function pick(mode: Mode) {
    update((b) => setMode(b, mode));
    setOpen(false);
  }

  return (
    <div ref={flow} className={s.modes}>
      <div
        ref={slide}
        className={`${u.seg} ${s.modeTabs}`}
        role="group"
        aria-label={t.mode.label}
      >
        {BASIC.map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={bill.mode === mode}
            onClick={() => pick(mode)}
          >
            {t.mode.names[mode]}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={advanced}
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setOpen(!open)}
        >
          {advanced ? t.mode.names[bill.mode] : t.mode.more}
          <ChevronDown size={16} className={s.chevron} />
        </button>
      </div>

      <ul id={panel} className={s.modeList} hidden={!open}>
        {ADVANCED.map((mode) => (
          <li key={mode}>
            <button type="button" aria-pressed={bill.mode === mode} onClick={() => pick(mode)}>
              <Pixel name={mode} />
              <b>{t.mode.names[mode]}</b>
              <span>{t.mode.hints[mode]}</span>
            </button>
          </li>
        ))}
      </ul>

      <p className={s.hint}>
        {t.mode.hints[bill.mode]}{" "}
        <Link href={`${localePath(locale, "/tutorial")}#${bill.mode}`}>{t.mode.guide}</Link>
      </p>
    </div>
  );
}
