"use client";

import { ScanLine, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Dialog } from "@/components/ui/dialog";
import { DecimalInput, MoneyInput, Segmented, Stepper } from "@/components/ui/inputs";
import u from "@/components/ui/ui.module.css";
import { createBill } from "@/lib/bill/state";
import { formatPercent } from "@/lib/bill/summary";
import { computeBill } from "@/lib/calculator/compute";
import { formatMoney, FULL, MAX_PRICE, MAX_QTY } from "@/lib/calculator/money";
import type { Bill, CurrencyCode, Fee } from "@/lib/calculator/types";
import type { Dict } from "@/lib/i18n";
import {
  mergeReceipt,
  parseReceipt,
  type ReadItem,
  type ReadReceipt,
} from "@/lib/v2/receiptParser";
import s from "./import.module.css";
import { Ornament } from "./ornament";

interface Props {
  bill: Bill;
  t: Dict;
  /** Gets the change to make to the bill, and how many dishes come with it. */
  onImport: (add: (bill: Bill) => Bill, dishes: number) => void;
  onClose: () => void;
}

/** Reads a receipt from text or a photo and lets people check every line before it joins the bill. */
export default function ImportDialog({ open, ...props }: Props & { open: boolean }) {
  return (
    <Dialog
      open={open}
      onClose={props.onClose}
      label={props.t.import.title}
      className={`${u.dialog} ${s.dialog}`}
    >
      <Importer {...props} />
    </Dialog>
  );
}

type Row = ReadItem & { on: boolean };

interface Charge extends Partial<Pick<Fee, "split">> {
  kind: "service" | "tax" | "discount" | "fee";
  name: string;
  value: number;
  /** In basis points instead of an amount. */
  percent: boolean;
  on: boolean;
}

interface Draft {
  rows: Row[];
  charges: Charge[];
  /** As it was read, before anybody changed or unticked something. */
  receipt: ReadReceipt;
}

function draftOf(text: string, currency: CurrencyCode, t: Dict): Draft {
  const receipt = parseReceipt(text, currency);
  const { service, tax, discount, fees } = receipt;
  const charges: Omit<Charge, "on">[] = [
    { kind: "service", name: t.receipt.service, value: service, percent: true },
    { kind: "tax", name: t.receipt.tax, value: tax, percent: true },
    {
      kind: "discount",
      name: t.receipt.discount,
      value: discount.value,
      percent: discount.kind === "percent",
    },
    ...fees.map(({ name, amount, split }) => ({
      kind: "fee" as const,
      name,
      value: amount,
      percent: false,
      split,
    })),
  ];
  return {
    rows: receipt.items.map((item) => ({ ...item, on: true })),
    charges: charges.filter(({ value }) => value > 0).map((charge) => ({ ...charge, on: true })),
    receipt,
  };
}

/** What is ticked, as a receipt again. */
function picked({ rows, charges, receipt }: Draft): ReadReceipt {
  const ticked = (kind: Charge["kind"]) =>
    charges.filter((charge) => charge.kind === kind && charge.on && charge.value > 0);
  const value = (kind: Charge["kind"]) => ticked(kind)[0]?.value ?? 0;
  return {
    ...receipt,
    items: rows.filter((row) => row.on && row.price > 0),
    service: value("service"),
    tax: value("tax"),
    discount: { ...receipt.discount, value: value("discount") },
    fees: ticked("fee").map(({ name, value, split = "equal" }) => ({ name, amount: value, split })),
  };
}

/** The list with one entry changed. */
const patched = <T,>(list: readonly T[], at: number, patch: Partial<T>): T[] =>
  list.map((entry, i) => (i === at ? { ...entry, ...patch } : entry));

function Importer({ bill, t, onImport, onClose }: Props) {
  const id = useId();
  const file = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState(() => draftOf("", bill.currency, t));
  /** True while the prices that could mean either are taken for one piece. */
  const [each, setEach] = useState(false);
  /** How far the photo has been read, `null` while none is. */
  const [share, setShare] = useState<number | null>(null);
  /** What went wrong with the last photo. */
  const [problem, setProblem] = useState("");
  const reading = useRef<AbortController>(undefined);

  useEffect(() => () => reading.current?.abort(), []);

  function type(next: string) {
    setText(next);
    setEach(false);
    setDraft(draftOf(next, bill.currency, t));
  }

  async function scan(photo: File | undefined) {
    if (!photo) return;
    const run = new AbortController();
    reading.current = run;
    setProblem("");
    setShare(0);
    try {
      // The reader weighs several megabytes, so it is fetched here and nowhere else.
      const { readPhoto } = await import("@/lib/v2/receiptOcr");
      const found = (await readPhoto(photo, setShare, run.signal)).trim();
      // In place of what was there: a second photo is nearly always a better one of the same receipt.
      if (found) type(found);
      else setProblem(t.import.failed);
    } catch (error) {
      // The browser says so itself when a file is no picture. Anything else is the reader not arriving.
      const unreadable = error instanceof DOMException;
      if (!run.signal.aborted) setProblem(unreadable ? t.import.failed : t.import.offline);
    }
    if (reading.current === run) setShare(null);
  }

  const money = (amount: number) => formatMoney(amount, bill.currency);
  const receipt = picked(draft);
  const { rows, charges } = draft;
  const sum = computeBill(mergeReceipt({ ...createBill(), currency: bill.currency }, receipt)).grandTotal;
  const printed = draft.receipt.total;
  const change = (at: number, patch: Partial<Row>) =>
    setDraft({ ...draft, rows: patched(rows, at, patch) });
  const charge = (at: number, patch: Partial<Charge>) =>
    setDraft({ ...draft, charges: patched(charges, at, patch) });

  let verdict = "";
  if (receipt.items.length) {
    if (printed === null) verdict = t.import.sum(money(sum));
    else if (printed === sum) verdict = t.import.same(money(sum));
    else verdict = t.import.differs(money(sum), money(printed), money(Math.abs(sum - printed)));
  }

  return (
    <>
      <header className={s.head}>
        <h2>
          <Ornament size={28} />
          {t.import.title}
        </h2>
        <button type="button" className={u.icon} aria-label={t.actions.close} onClick={onClose}>
          <X size={22} />
        </button>
      </header>

      <div className={s.body}>
        <p className={s.help}>{t.import.help}</p>
        <label className={u.field}>
          <span className={u.label}>{t.import.text}</span>
          <textarea
            className={u.input}
            rows={5}
            spellCheck={false}
            placeholder={t.import.example}
            value={text}
            onChange={(event) => type(event.currentTarget.value)}
          />
        </label>

        <div className={s.scan}>
          <input
            ref={file}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              void scan(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
          {share === null ? (
            <button
              type="button"
              className={u.btn}
              aria-describedby={`${id}-private`}
              onClick={() => file.current!.click()}
            >
              <ScanLine size={18} />
              {t.import.scan}
            </button>
          ) : (
            <p className={s.reading} role="status">
              <Ornament waiting />
              {share ? t.import.reading(formatPercent(Math.round(share * 100) * 100, t)) : t.import.loading}
              <button
                type="button"
                className={u.btn}
                data-kind="text"
                onClick={() => {
                  reading.current?.abort();
                  setShare(null);
                }}
              >
                {t.import.stop}
              </button>
            </p>
          )}
          <p id={`${id}-private`} className={u.help}>
            {t.import.onDevice}
          </p>
        </div>
        {problem && (
          <p role="alert" className={s.failed}>
            {problem}
          </p>
        )}

        {text.trim() && (
          <section className={s.found} aria-labelledby={`${id}-found`}>
            <div role="status">
              <h3 id={`${id}-found`}>{rows.length ? t.import.found(rows.length) : t.import.none}</h3>
            </div>
            {rows.length > 0 && <p className={u.help}>{t.import.check}</p>}

            {rows.some((row) => row.unsure) && (
              <div className={u.field}>
                <p className={u.label}>{t.import.unsure}</p>
                <Segmented
                  label={t.import.unsure}
                  value={each ? "each" : "all"}
                  options={[
                    ["all", t.import.all],
                    ["each", t.import.each],
                  ]}
                  onChange={(next) => {
                    if ((next === "each") === each) return;
                    setEach(!each);
                    setDraft({
                      ...draft,
                      rows: rows.map((row) =>
                        row.unsure
                          ? { ...row, price: each ? Math.round(row.price / row.qty) : row.price * row.qty }
                          : row,
                      ),
                    });
                  }}
                />
              </div>
            )}

            <ul className={s.rows}>
              {rows.map((row, i) => {
                const label = row.name || t.items.unnamed(i + 1);
                return (
                  <li key={i} data-off={!row.on || undefined}>
                    <Tick label={t.import.include(label)} on={row.on} onChange={(on) => change(i, { on })} />
                    <span className={u.box}>
                      <input
                        type="text"
                        autoComplete="off"
                        maxLength={60}
                        aria-label={`${t.items.name} ${i + 1}`}
                        value={row.name}
                        onChange={(event) => change(i, { name: event.currentTarget.value })}
                      />
                    </span>
                    <MoneyInput
                      label={`${t.items.price}, ${label}`}
                      value={row.price || null}
                      currency={bill.currency}
                      max={MAX_PRICE}
                      onChange={(price) => change(i, { price })}
                    />
                    <Stepper
                      label={`${t.items.qty} ${label}`}
                      less={t.items.less}
                      more={t.items.moreQty}
                      value={row.qty}
                      min={1}
                      max={MAX_QTY}
                      onChange={(qty) => change(i, { qty })}
                    />
                  </li>
                );
              })}
            </ul>

            {charges.length > 0 && (
              <>
                <h4 className={u.label}>{t.import.charges}</h4>
                <ul className={s.charges}>
                  {charges.map(({ name, value, percent, on }, i) => (
                    <li key={i} data-off={!on || undefined}>
                      <Tick
                        label={t.import.include(name)}
                        on={on}
                        onChange={(next) => charge(i, { on: next })}
                      >
                        {name}
                      </Tick>
                      {percent ? (
                        <DecimalInput
                          label={name}
                          value={value}
                          suffix="%"
                          max={FULL}
                          comma={t.decimalComma}
                          onChange={(next) => charge(i, { value: next })}
                        />
                      ) : (
                        <MoneyInput
                          label={name}
                          value={value || null}
                          currency={bill.currency}
                          max={MAX_PRICE}
                          onChange={(next) => charge(i, { value: next })}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}
      </div>

      <footer className={s.foot}>
        <p role="status" data-off={(printed !== null && printed !== sum) || undefined}>
          {verdict}
        </p>
        <button
          type="button"
          className={u.btn}
          data-kind="primary"
          disabled={!receipt.items.length || share !== null}
          onClick={() => onImport((b) => mergeReceipt(b, receipt), receipt.items.length)}
        >
          {t.import.apply(receipt.items.length)}
        </button>
      </footer>
    </>
  );
}

function Tick({
  label,
  on,
  onChange,
  children,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
  children?: ReactNode;
}) {
  return (
    <label className={s.tick}>
      <input
        type="checkbox"
        aria-label={label}
        checked={on}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      {children}
    </label>
  );
}
