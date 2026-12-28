"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { Chip, DecimalInput, MoneyInput, Segmented, Select } from "@/components/ui/inputs";
import { flow } from "@/components/ui/motion";
import u from "@/components/ui/ui.module.css";
import { MAX_FEES, nextId } from "@/lib/bill/state";
import { formatPercent } from "@/lib/bill/summary";
import { CURRENCIES, formatMoney, FULL, MAX_PRICE } from "@/lib/calculator/money";
import { TAX_BASES, type CurrencyCode, type Fee, type TaxBase } from "@/lib/calculator/types";
import { AmountOrPercent } from "./amounts";
import type { EditorProps } from "./editor";
import { RemoveButton } from "./remove-button";
import s from "./workspace.module.css";

const SERVICE = [0, 500, 700, 1_000];
const TAX = [0, 1_000, 1_100];

/** Percentage chips plus a free field, for service and tax. */
function PercentField({
  label,
  value,
  presets,
  t,
  onChange,
}: {
  label: string;
  value: number;
  presets: readonly number[];
  t: EditorProps["t"];
  onChange: (value: number) => void;
}) {
  return (
    <div className={u.field}>
      <p className={u.label}>{label}</p>
      <div className={s.percentField} role="group" aria-label={label}>
        {presets.map((preset) => (
          <Chip key={preset} pressed={value === preset} onClick={() => onChange(preset)}>
            {formatPercent(preset, t)}
          </Chip>
        ))}
        <DecimalInput
          label={t.charges.otherLabel(label)}
          value={presets.includes(value) ? null : value}
          suffix="%"
          max={FULL}
          comma={t.decimalComma}
          placeholder={t.charges.other}
          onChange={onChange}
        />
      </div>
    </div>
  );
}

/**
 * Four choices share the width of a phone. So a code may stand above its number here, and a
 * currency that rounds to whole units leaves out the zeros behind the decimal point.
 */
function stepLabel(step: number, currency: CurrencyCode) {
  const { decimals, steps } = CURRENCIES[currency];
  const whole = decimals > 0 && steps.every((s) => s % 10 ** decimals === 0);
  const label = formatMoney(step, currency).replace("\u00a0", " ");
  return whole ? label.slice(0, -1 - decimals) : label;
}

type FieldProps = Omit<EditorProps, "result">;

export const ServiceField = ({ bill, t, update }: FieldProps) => (
  <PercentField
    label={t.charges.service}
    value={bill.service}
    presets={SERVICE}
    t={t}
    onChange={(service) => update((b) => ({ ...b, service }))}
  />
);

export const TaxField = ({ bill, t, update }: FieldProps) => (
  <PercentField
    label={t.charges.tax}
    value={bill.tax}
    presets={TAX}
    t={t}
    onChange={(tax) => update((b) => ({ ...b, tax }))}
  />
);

export function ChargesEditor({ bill, result, t, update }: EditorProps) {
  const { discount, rounding } = bill;
  const money = (amount: number) => formatMoney(amount, bill.currency);
  const patchFee = (id: string, change: Partial<Fee>) =>
    update((b) => ({ ...b, fees: b.fees.map((f) => (f.id === id ? { ...f, ...change } : f)) }));

  return (
    <div ref={flow} className={s.charges}>
      <ServiceField bill={bill} t={t} update={update} />
      <TaxField bill={bill} t={t} update={update} />

      {(bill.tax > 0 || bill.taxBase !== "net") && (
        <div className={u.field}>
          <p className={u.label}>{t.charges.taxBase}</p>
          <Select
            label={t.charges.taxBase}
            value={bill.taxBase}
            onChange={(taxBase) => update((b) => ({ ...b, taxBase: taxBase as TaxBase }))}
          >
            {TAX_BASES.map((base) => (
              <option key={base} value={base}>
                {t.charges.taxBases[base]}
              </option>
            ))}
          </Select>
          <p className={u.help}>{t.charges.taxBaseHelp[bill.taxBase]}</p>
        </div>
      )}

      <div className={u.field}>
        <p className={u.label}>{t.charges.discount}</p>
        <AmountOrPercent
          bill={bill}
          t={t}
          kind={discount.kind}
          value={discount.value}
          label={t.charges.discount}
          unitLabel={t.charges.discountUnit}
          onChange={(kind, value) =>
            update((b) => ({ ...b, discount: { ...b.discount, kind, value } }))
          }
        />
        {discount.kind === "percent" && discount.value > 0 && (
          <MoneyInput
            showLabel
            label={t.charges.cap}
            value={discount.cap || null}
            currency={bill.currency}
            placeholder={t.charges.noCap}
            onChange={(cap) => update((b) => ({ ...b, discount: { ...b.discount, cap } }))}
          />
        )}
      </div>

      <div className={u.field}>
        <p className={u.label}>{t.charges.fees}</p>
        {bill.fees.length > 0 && (
          <ul className={s.fees}>
            {bill.fees.map((fee) => {
              const name = fee.name.trim() || t.receipt.fee;
              return (
                <li key={fee.id}>
                  <div className={s.itemHead}>
                    <span className={u.box}>
                      <input
                        type="text"
                        autoComplete="off"
                        maxLength={40}
                        aria-label={t.charges.feeName}
                        placeholder={t.charges.feeName}
                        value={fee.name}
                        onChange={(event) => patchFee(fee.id, { name: event.currentTarget.value })}
                      />
                    </span>
                    <RemoveButton
                      label={t.charges.feeRemove(name)}
                      onRemove={() =>
                        update(
                          (b) => ({ ...b, fees: b.fees.filter((f) => f.id !== fee.id) }),
                          t.actions.removed(name),
                        )
                      }
                    />
                  </div>
                  <MoneyInput
                    label={t.charges.feeAmount(name)}
                    value={fee.amount || null}
                    currency={bill.currency}
                    max={MAX_PRICE}
                    onChange={(amount) => patchFee(fee.id, { amount })}
                  />
                  <Segmented
                    label={t.charges.feeSplit(name)}
                    value={fee.split}
                    options={[
                      ["equal", t.charges.feeEqual],
                      ["proportional", t.charges.feeProportional],
                    ]}
                    onChange={(split) => patchFee(fee.id, { split })}
                  />
                </li>
              );
            })}
          </ul>
        )}
        {bill.fees.length < MAX_FEES && (
          <div className={u.chips}>
            {[...t.charges.feePresets, t.charges.other].map((preset) => (
              <Chip
                key={preset}
                onClick={() =>
                  update((b) => ({
                    ...b,
                    fees: [
                      ...b.fees,
                      {
                        id: nextId("f", b.fees),
                        name: preset === t.charges.other ? "" : preset,
                        amount: 0,
                        split: "equal",
                      },
                    ],
                  }))
                }
              >
                <Plus size={14} className={s.plus} />
                {preset}
              </Chip>
            ))}
          </div>
        )}
      </div>

      <div className={u.field}>
        <p className={u.label}>{t.charges.rounding}</p>
        <Segmented
          label={t.charges.rounding}
          value={String(rounding.step)}
          options={[
            ["0", t.charges.exact],
            ...CURRENCIES[bill.currency].steps.map(
              (step) => [String(step), stepLabel(step, bill.currency)] as const,
            ),
          ]}
          onChange={(step) =>
            update((b) => ({ ...b, rounding: { ...b.rounding, step: Number(step) } }))
          }
        />
        {rounding.step > 0 && (
          <>
            <Segmented
              label={t.charges.direction}
              value={rounding.dir}
              options={[
                ["up", t.charges.up],
                ["nearest", t.charges.nearest],
              ]}
              onChange={(dir) => update((b) => ({ ...b, rounding: { ...b.rounding, dir } }))}
            />
            {result.surplus !== 0 && (
              <p className={u.help}>
                {t.receipt.rounding}: {result.surplus > 0 && "+"}
                {money(result.surplus)}.{" "}
                {result.surplus > 0 ? t.receipt.roundingUp : t.receipt.roundingDown}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** "Service 5%, PB1 10%" for the closed row. */
export function chargesSummary({ bill, result, t }: Omit<EditorProps, "update">): string {
  const parts = [
    bill.service > 0 && `${t.receipt.service} ${formatPercent(bill.service, t)}`,
    bill.tax > 0 && `${t.receipt.tax} ${formatPercent(bill.tax, t)}`,
    bill.discount.value > 0 &&
      (bill.discount.kind === "percent"
        ? `${t.receipt.discount} ${formatPercent(bill.discount.value, t)}`
        : `${t.receipt.discount} ${formatMoney(bill.discount.value, bill.currency)}`),
    result.fees > 0 && `${t.receipt.fee} ${formatMoney(result.fees, bill.currency)}`,
    bill.rounding.step > 0 && `${t.charges.rounding} ${formatMoney(bill.rounding.step, bill.currency)}`,
  ].filter(Boolean);
  return parts.join(", ") || t.charges.none;
}

/** A closed row that says what is inside it. */
export function Fold({
  icon,
  title,
  value,
  startOpen = false,
  heading: Heading = "h2",
  children,
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
  startOpen?: boolean;
  heading?: "h2" | "h4";
  children: React.ReactNode;
}) {
  const [toggled, setToggled] = useState<boolean | null>(null);
  const open = toggled ?? startOpen;
  return (
    <details
      className={s.fold}
      open={open}
      onToggle={(event) => {
        if (event.currentTarget.open !== open) setToggled(event.currentTarget.open);
      }}
    >
      <summary>
        {icon}
        <Heading>{title}</Heading>
        <span>{value}</span>
        <ChevronDown size={18} className={s.chevron} />
      </summary>
      <div ref={flow} className={s.foldBody}>
        {children}
      </div>
    </details>
  );
}
