"use client";

import { Chip, DecimalInput, MoneyInput, Segmented, Switch } from "@/components/ui/inputs";
import u from "@/components/ui/ui.module.css";
import { updatePerson } from "@/lib/bill/state";
import { personName } from "@/lib/bill/summary";
import { clampInt, CURRENCIES, formatMoney, formatNumber, FULL } from "@/lib/calculator/money";
import type { CurrencyCode } from "@/lib/calculator/types";
import type { EditorProps } from "./editor";
import { PercentEditor, WeightEditor } from "./shares";
import s from "./workspace.module.css";

/** The bill total, for every mode that does not list dishes. */
export function TotalField({ bill, t, update }: Omit<EditorProps, "result">) {
  return (
    <MoneyInput
      size="big"
      showLabel
      label={t.amount.label}
      help={t.amount.help}
      value={bill.amount || null}
      currency={bill.currency}
      onChange={(amount) => update((b) => ({ ...b, amount }))}
    />
  );
}

export function EqualEditor({ bill, t, update }: EditorProps) {
  const paying = bill.people.filter((p) => !p.excluded).length;
  if (bill.people.length < 3) return null;
  return (
    <div className={u.field}>
      <p className={u.label}>{t.equal.who}</p>
      <div className={u.chips} role="group" aria-label={t.equal.who}>
        {bill.people.map((person) => (
          <Chip
            key={person.id}
            pressed={!person.excluded}
            onClick={() => {
              // Somebody has to pay, so the last one stays in.
              if (person.excluded || paying > 1) {
                update((b) => updatePerson(b, person.id, { excluded: !person.excluded }));
              }
            }}
          >
            {personName(person, t)}
          </Chip>
        ))}
      </div>
      <p className={u.help}>{t.equal.help}</p>
    </div>
  );
}

/** Someone who typed 50 before noticing the unit meant 50%, so that number is kept. */
export function toPercent(value: number, currency: CurrencyCode): number {
  const typed = value / 10 ** CURRENCIES[currency].decimals;
  return typed <= 100 ? clampInt(typed * 100, 0, FULL) : 0;
}

/** Amount or percentage, used by treats and discounts. */
export function AmountOrPercent({
  bill,
  t,
  kind,
  value,
  label,
  unitLabel,
  onChange,
}: Pick<EditorProps, "bill" | "t"> & {
  kind: "amount" | "percent";
  value: number;
  label: string;
  unitLabel: string;
  onChange: (kind: "amount" | "percent", value: number) => void;
}) {
  return (
    <div className={s.either}>
      {kind === "percent" ? (
        <DecimalInput
          label={label}
          value={value || null}
          suffix="%"
          max={FULL}
          comma={t.decimalComma}
          placeholder="0"
          onChange={(next) => onChange("percent", next)}
        />
      ) : (
        <MoneyInput
          label={label}
          value={value || null}
          currency={bill.currency}
          onChange={(next) => onChange("amount", next)}
        />
      )}
      <Segmented
        fit
        label={unitLabel}
        value={kind}
        options={[
          ["amount", CURRENCIES[bill.currency].symbol],
          ["percent", "%"],
        ]}
        onChange={(next) => {
          if (next !== kind) onChange(next, next === "percent" ? toPercent(value, bill.currency) : 0);
        }}
      />
    </div>
  );
}

export function TreatEditor(props: EditorProps) {
  const { bill, result, t, update } = props;
  const left = result.grandTotal - result.people.reduce((sum, p) => sum + p.covered, 0);
  const hosted = bill.people.some((p) => p.treatValue > 0);

  return (
    <>
      <p className={u.help}>{t.treat.help}</p>
      <ul className={s.rows}>
        {bill.people.map((person) => {
          const name = personName(person, t);
          return (
            <li key={person.id} className={s.pair}>
              <p className={s.who}>
                <span>{name}</span>
              </p>
              <AmountOrPercent
                bill={bill}
                t={t}
                kind={person.treatKind}
                value={person.treatValue}
                label={t.treat.amount(name)}
                unitLabel={t.treat.unit(name)}
                onChange={(treatKind, treatValue) =>
                  update((b) => updatePerson(b, person.id, { treatKind, treatValue }))
                }
              />
              {person.treatValue > 0 && (
                <Switch
                  checked={person.treatJoins}
                  onChange={(treatJoins) =>
                    update((b) => updatePerson(b, person.id, { treatJoins }))
                  }
                >
                  {t.treat.joins}
                </Switch>
              )}
            </li>
          );
        })}
      </ul>
      <div className={s.rest}>
        <p className={s.who}>
          <span>{t.treat.left}</span>
          <b className="figure">{formatMoney(left, bill.currency)}</b>
        </p>
        {hosted && (
          <>
            <div className={u.field}>
              <p className={u.label}>{t.treat.rest}</p>
              <Segmented
                label={t.treat.rest}
                value={bill.treatSplit}
                options={(["equal", "percent", "weight"] as const).map((key) => [
                  key,
                  t.treat.split[key],
                ])}
                onChange={(treatSplit) => update((b) => ({ ...b, treatSplit }))}
              />
            </div>
            {bill.treatSplit === "percent" && <PercentEditor {...props} />}
            {bill.treatSplit === "weight" && <WeightEditor {...props} />}
          </>
        )}
      </div>
    </>
  );
}

export function CustomEditor({ bill, result, t, update }: EditorProps) {
  const open = bill.people.filter((p) => p.fixed === null).length;
  const fixed = bill.people.reduce((sum, p) => sum + (p.fixed ?? 0), 0);
  const money = (amount: number) => formatMoney(Math.abs(amount), bill.currency);
  const { unassigned, grandTotal } = result;

  let status = t.custom.ok;
  if (unassigned > 0) status = t.custom.short(money(unassigned));
  else if (unassigned < 0) status = t.custom.over(money(unassigned));
  else if (open) status = t.custom.rest(money(grandTotal - fixed), open);

  return (
    <>
      <p className={u.help}>{t.custom.help}</p>
      <ul className={s.rows}>
        {bill.people.map((person, i) => {
          const name = personName(person, t);
          return (
            <li key={person.id} className={s.pair}>
              <p className={s.who}>
                <span>
                  {name} {person.fixed === null && <small>{t.custom.auto}</small>}
                </span>
              </p>
              <MoneyInput
                label={t.custom.amount(name)}
                value={person.fixed}
                currency={bill.currency}
                placeholder={formatNumber(result.people[i].exact, bill.currency)}
                onChange={(amount, empty) =>
                  update((b) => updatePerson(b, person.id, { fixed: empty ? null : amount }))
                }
              />
            </li>
          );
        })}
      </ul>
      {grandTotal > 0 && (
        <div className={s.status} data-off={unassigned !== 0 || undefined}>
          <p role="status">{unassigned ? <b>{status}</b> : status}</p>
        </div>
      )}
    </>
  );
}
