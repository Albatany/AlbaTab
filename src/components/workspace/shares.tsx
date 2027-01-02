"use client";

import { Lock, LockOpen, Scale } from "lucide-react";
import { useRef, type CSSProperties } from "react";
import { DecimalInput } from "@/components/ui/inputs";
import u from "@/components/ui/ui.module.css";
import { RollingCurrency } from "@/components/v2/rolling-currency";
import { MAX_WEIGHT } from "@/lib/bill/schema";
import { rebalance, setPercent, sharers, toggleLock, updatePerson } from "@/lib/bill/state";
import { formatPercent, personName } from "@/lib/bill/summary";
import { allocate, formatHundredths, formatMoney, FULL } from "@/lib/calculator/money";
import type { EditorProps } from "./editor";
import s from "./workspace.module.css";

const WEIGHTS = [50, 100, 150, 200, 300];

/** What the control next to it is worth right now. After a treat, only the leftover counts. */
function amountOf({ bill, result }: EditorProps, id: string) {
  const { total, exact, covered } = result.people[bill.people.findIndex((p) => p.id === id)];
  return formatMoney(bill.mode === "treat" ? exact - covered : total, bill.currency);
}

export function PercentEditor(props: EditorProps) {
  const { bill, t, update } = props;
  /** The last people edited keep their number while the others absorb the difference. */
  const recent = useRef<string[]>([]);
  const group = sharers(bill);
  const sum = group.reduce((total, p) => total + p.percent, 0);
  const off = Math.abs(FULL - sum);

  function change(id: string, value: number) {
    recent.current = [id, ...recent.current.filter((x) => x !== id)].slice(0, group.length - 1);
    update((b) => setPercent(b, id, value, recent.current));
  }

  return (
    <>
      <ul className={s.rows}>
        {group.map((person) => {
          const name = personName(person, t);
          return (
            <li key={person.id} className={s.percent}>
              <p className={s.who}>
                <span>{name}</span>
                <span className="figure">
                  <RollingCurrency>{amountOf(props, person.id)}</RollingCurrency>
                </span>
              </p>
              <input
                type="range"
                className={s.slider}
                min={0}
                max={FULL}
                step={100}
                disabled={person.locked}
                aria-label={t.percent.slider(name)}
                aria-valuetext={formatPercent(person.percent, t)}
                style={{ "--at": `${person.percent / 100}%` } as CSSProperties}
                value={person.percent}
                onChange={(event) => change(person.id, Number(event.currentTarget.value))}
              />
              <div className={s.exact} data-locked={person.locked || undefined}>
                <DecimalInput
                  label={t.percent.exact(name)}
                  value={person.percent}
                  suffix="%"
                  max={FULL}
                  comma={t.decimalComma}
                  onChange={(value) => change(person.id, value)}
                />
              </div>
              <button
                type="button"
                className={u.icon}
                aria-pressed={person.locked}
                aria-label={person.locked ? t.percent.unlock(name) : t.percent.lock(name)}
                onClick={() => update((b) => toggleLock(b, person.id))}
              >
                {person.locked ? <Lock size={18} /> : <LockOpen size={18} />}
              </button>
            </li>
          );
        })}
      </ul>
      <div className={s.status} data-off={off > 0 || undefined}>
        <p role="status">
          {off === 0 ? (
            t.percent.ok
          ) : (
            <>
              <b>{(sum < FULL ? t.percent.short : t.percent.over)(formatPercent(off, t))}</b>{" "}
              {t.percent.meanwhile}
            </>
          )}
        </p>
        <button
          type="button"
          className={u.btn}
          disabled={off === 0}
          onClick={() => {
            recent.current = [];
            update(rebalance);
          }}
        >
          <Scale size={18} />
          {t.percent.balance}
        </button>
      </div>
    </>
  );
}

export function WeightEditor(props: EditorProps) {
  const { bill, t, update } = props;
  const group = sharers(bill);
  const effective = allocate(FULL, group.map((p) => p.weight));

  return (
    <ul className={s.rows}>
      {group.map((person, i) => {
        const name = personName(person, t);
        const preset = WEIGHTS.includes(person.weight);
        return (
          <li key={person.id} className={s.weight}>
            <p className={s.who}>
              <span>
                {name} <small className="figure">{formatPercent(effective[i], t)}</small>
              </span>
              <span className="figure">
                <RollingCurrency>{amountOf(props, person.id)}</RollingCurrency>
              </span>
            </p>
            <div className={u.seg} role="group" aria-label={name}>
              {WEIGHTS.map((weight) => {
                const label = `${formatHundredths(weight, t.decimalComma)}x`;
                return (
                  <button
                    key={weight}
                    type="button"
                    aria-pressed={person.weight === weight}
                    aria-label={t.weight.preset(name, label)}
                    onClick={() => update((b) => updatePerson(b, person.id, { weight }))}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <DecimalInput
              label={t.weight.custom(name)}
              value={preset ? null : person.weight}
              suffix="x"
              max={MAX_WEIGHT}
              comma={t.decimalComma}
              placeholder={t.weight.other}
              onChange={(weight) => update((b) => updatePerson(b, person.id, { weight }))}
            />
          </li>
        );
      })}
    </ul>
  );
}
