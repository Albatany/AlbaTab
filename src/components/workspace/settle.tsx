"use client";

import { MoneyInput, Select, Switch } from "@/components/ui/inputs";
import u from "@/components/ui/ui.module.css";
import { QrisField } from "@/components/v2/qris";
import { setPaidBy, updatePerson } from "@/lib/bill/state";
import { nameOf, personName } from "@/lib/bill/summary";
import { formatMoney } from "@/lib/calculator/money";
import type { Bill } from "@/lib/calculator/types";
import type { EditorProps } from "./editor";
import s from "./workspace.module.css";

/** Several people paid at the cashier: who sends how much to whom. */
export function SettleEditor({ bill, result, t, update }: EditorProps) {
  const settlement = result.settlement;
  const money = (amount: number) => formatMoney(amount, bill.currency);
  const delta = settlement?.delta ?? 0;
  const transfers = settlement?.transfers ?? [];

  return (
    <>
      <Switch
        checked={bill.settle}
        onChange={(settle) => update((b) => ({ ...b, settle }))}
      >
        {t.settle.toggle}
      </Switch>
      {settlement && (
        <>
          <p className={u.help}>{t.settle.help}</p>
          <ul className={s.rows}>
            {bill.people.map((person) => {
              const name = personName(person, t);
              return (
                <li key={person.id} className={s.pair}>
                  <p className={s.who}>
                    <span>{name}</span>
                  </p>
                  <div className={s.paid}>
                    <MoneyInput
                      label={t.settle.paid(name)}
                      value={person.paid || null}
                      currency={bill.currency}
                      onChange={(paid) => update((b) => updatePerson(b, person.id, { paid }))}
                    />
                    <button
                      type="button"
                      className={u.btn}
                      disabled={delta <= 0}
                      aria-label={t.settle.restLabel(name)}
                      onClick={() =>
                        update((b) => updatePerson(b, person.id, { paid: person.paid + delta }))
                      }
                    >
                      {t.settle.rest}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {result.grandTotal > 0 && (
            <div className={s.status} data-off={delta !== 0 || undefined}>
              <div role="status">
                {delta !== 0 && (
                  <b>{(delta > 0 ? t.settle.short : t.settle.over)(money(Math.abs(delta)))}</b>
                )}
                {delta === 0 && transfers.length === 0 && result.unassigned === 0 && t.settle.done}
                {transfers.length > 0 && (
                  <ul className={s.transfers}>
                    {transfers.map(({ from, to, amount }) => (
                      <li key={from + to}>
                        {t.receipt.transferLine(nameOf(bill, from, t), nameOf(bill, to, t))}{" "}
                        <b className="figure">{money(amount)}</b>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}

/** Partners and families: the breakdown stays per person, the bill goes to one payer. */
export function GroupEditor({ bill, t, update }: Omit<EditorProps, "result">) {
  return (
    <>
      <p className={u.help}>{t.group.help}</p>
      <ul className={s.rows}>
        {bill.people.map((person) => {
          const name = personName(person, t);
          return (
            <li key={person.id} className={s.pair}>
              <p className={s.who}>
                <span>{name}</span>
              </p>
              <Select
                label={t.group.label(name)}
                value={person.paidBy ?? ""}
                onChange={(payer) => update((b) => setPaidBy(b, person.id, payer || null))}
              >
                <option value="">{t.group.self}</option>
                {bill.people
                  .filter((other) => other.id !== person.id)
                  .map((other) => (
                    <option key={other.id} value={other.id}>
                      {personName(other, t)}
                    </option>
                  ))}
              </Select>
            </li>
          );
        })}
      </ul>
    </>
  );
}

const METHODS = ["BCA", "Mandiri", "BNI", "BRI", "BSI", "Jago", "GoPay", "OVO", "DANA", "ShopeePay"];

export function TextField({
  label,
  value,
  max,
  placeholder,
  list,
  inputMode,
  onChange,
}: {
  label: string;
  value: string;
  max: number;
  placeholder?: string;
  list?: string;
  inputMode?: "numeric";
  onChange: (value: string) => void;
}) {
  return (
    <label className={u.field}>
      <span className={u.label}>{label}</span>
      <input
        type="text"
        className={u.input}
        autoComplete="off"
        maxLength={max}
        placeholder={placeholder}
        list={list}
        inputMode={inputMode}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    </label>
  );
}

export function PaymentEditor({ bill, t, update }: Omit<EditorProps, "result">) {
  const patch = (change: Partial<Bill["payment"]>) =>
    update((b) => ({ ...b, payment: { ...b.payment, ...change } }));
  return (
    <div className={s.fields}>
      <p className={u.help}>{t.payment.help}</p>
      <TextField
        label={t.payment.method}
        value={bill.payment.method}
        max={40}
        list="payment-methods"
        onChange={(method) => patch({ method })}
      />
      <datalist id="payment-methods">
        {METHODS.map((method) => (
          <option key={method} value={method} />
        ))}
      </datalist>
      <TextField
        label={t.payment.number}
        value={bill.payment.number}
        max={40}
        inputMode="numeric"
        onChange={(number) => patch({ number })}
      />
      <TextField
        label={t.payment.holder}
        value={bill.payment.holder}
        max={40}
        onChange={(holder) => patch({ holder })}
      />
      <QrisField bill={bill} t={t} update={update} />
    </div>
  );
}
