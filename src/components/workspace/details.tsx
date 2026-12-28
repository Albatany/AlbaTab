"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { startTransition, useEffect, useId, useState } from "react";
import { Coin } from "@/components/brand/pixel";
import { Dialog } from "@/components/ui/dialog";
import u from "@/components/ui/ui.module.css";
import { COMMON, currencyLabel, currencyName, matchesCurrency } from "@/content/currencies";
import { setCurrency } from "@/lib/bill/state";
import { CURRENCIES } from "@/lib/calculator/money";
import type { CurrencyCode } from "@/lib/calculator/types";
import type { Dict } from "@/lib/i18n";
import type { EditorProps } from "./editor";
import { TextField } from "./settle";
import s from "./workspace.module.css";

export function DetailsEditor({ bill, t, update }: Omit<EditorProps, "result">) {
  return (
    <div className={s.fields}>
      <TextField
        label={t.details.billTitle}
        value={bill.title}
        max={60}
        placeholder={t.details.billTitleExample}
        onChange={(title) => update((b) => ({ ...b, title }))}
      />
      <CurrencyPicker
        value={bill.currency}
        t={t}
        onChange={(code) => update((b) => setCurrency(b, code))}
      />
    </div>
  );
}

interface Props {
  value: CurrencyCode;
  t: Dict;
  onChange: (code: CurrencyCode) => void;
}

/** Looks like the other selects, but opens a list that can be searched. */
function CurrencyPicker({ value, t, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const label = currencyLabel(value, t);
  return (
    <div className={u.field}>
      <p className={u.label}>{t.details.currency}</p>
      <span className={u.select}>
        <button
          type="button"
          className={s.currency}
          aria-haspopup="dialog"
          aria-label={`${t.details.currency}: ${label}`}
          onClick={() => setOpen(true)}
        >
          <Coin currency={value} />
          {label}
        </button>
        <ChevronDown size={18} />
      </span>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        label={t.details.currency}
        className={`${u.dialog} ${s.currencies}`}
      >
        <CurrencyList
          value={value}
          t={t}
          onClose={() => setOpen(false)}
          onChange={(code) => {
            onChange(code);
            setOpen(false);
          }}
        />
      </Dialog>
    </div>
  );
}

function CurrencyList({ value, t, onChange, onClose }: Props & { onClose: () => void }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";
  /** The long tail follows once the dialog has come to rest, so it opens quickly on any phone. */
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => startTransition(() => setSettled(true)), 500);
    return () => clearTimeout(timer);
  }, []);

  // The chosen one leads, so it is on screen however far down the alphabet it is.
  const first = [...new Set([value, ...COMMON])];
  const others = (Object.keys(CURRENCIES) as CurrencyCode[])
    .filter((code) => !first.includes(code))
    .sort((a, b) => currencyName(a, t).localeCompare(currencyName(b, t), t.lang));
  const found = [...first, ...others].filter((code) => matchesCurrency(code, query));
  const groups: [string, CurrencyCode[]][] = searching
    ? [[found.length ? t.details.found(found.length) : t.details.none, found]]
    : [
        [t.details.common, first],
        [t.details.others, settled ? others : []],
      ];

  return (
    <>
      <div className={s.currencyHead}>
        <h2>{t.details.currency}</h2>
        <button type="button" className={u.icon} aria-label={t.actions.close} onClick={onClose}>
          <X size={22} />
        </button>
        <span className={u.box}>
          <Search size={18} aria-hidden="true" />
          <input
            // With a mouse you can type right away. On a phone the keyboard would cover the list.
            ref={(input) => {
              input?.toggleAttribute("autofocus", matchMedia("(pointer: fine)").matches);
            }}
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            aria-label={t.details.search}
            placeholder={t.details.searchExample}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
        </span>
      </div>
      <div className={s.currencyList}>
        {groups.map(([title, codes], i) => (
          <div key={i}>
            <p id={id + i} className={u.label} role={i === 0 ? "status" : undefined}>
              {title}
            </p>
            <ul className={s.modeList} aria-labelledby={id + i}>
              {codes.map((code) => (
                <li key={code}>
                  <button type="button" aria-pressed={code === value} onClick={() => onChange(code)}>
                    <Coin currency={code} />
                    {currencyName(code, t)}
                    <span>
                      {CURRENCIES[code].symbol !== code && `${CURRENCIES[code].symbol} `}
                      {code}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}
