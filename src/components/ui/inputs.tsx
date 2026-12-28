"use client";

import { ChevronDown, Minus, Plus } from "lucide-react";
import { useId, useState, type MouseEventHandler, type ReactNode } from "react";
import {
  clampInt,
  CURRENCIES,
  formatHundredths,
  formatNumber,
  MAX_AMOUNT,
  parseHundredths,
  parseMoney,
} from "@/lib/calculator/money";
import type { CurrencyCode } from "@/lib/calculator/types";
import { slide } from "./motion";
import u from "./ui.module.css";

interface MoneyProps {
  label: string;
  /** Shows the label above the field instead of only announcing it. */
  showLabel?: boolean;
  /** `null` shows an empty field. */
  value: number | null;
  currency: CurrencyCode;
  onChange: (value: number, empty: boolean) => void;
  max?: number;
  placeholder?: string;
  help?: string;
  size?: "big";
  onEnter?: () => void;
}

/**
 * Money field. Currencies without cents get their thousand separators while typing, with the caret
 * kept next to the same digit; the others are formatted when the field is left.
 */
export function MoneyInput({
  label,
  showLabel,
  value,
  currency,
  onChange,
  max = MAX_AMOUNT,
  placeholder = "0",
  help,
  size,
  onEnter,
}: MoneyProps) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const live = CURRENCIES[currency].decimals === 0;

  function type(input: HTMLInputElement) {
    const empty = !/\d/.test(input.value);
    const amount = empty ? 0 : parseMoney(input.value, currency, max);
    if (live) {
      const caret = input.selectionStart ?? input.value.length;
      let digits = input.value.slice(0, caret).replace(/\D/g, "").length;
      const text = empty ? "" : formatNumber(amount, currency);
      let position = 0;
      while (digits > 0 && position < text.length) {
        if (/\d/.test(text[position])) digits -= 1;
        position += 1;
      }
      input.value = text;
      input.setSelectionRange(position, position);
    }
    setDraft(input.value);
    onChange(amount, empty);
  }

  const field = (
    <span className={u.box} data-figure data-size={size}>
      <span aria-hidden="true">{CURRENCIES[currency].symbol}</span>
      <input
        id={id}
        type="text"
        inputMode={live ? "numeric" : "decimal"}
        autoComplete="off"
        aria-label={showLabel ? undefined : label}
        aria-describedby={help ? `${id}-help` : undefined}
        placeholder={placeholder}
        value={draft ?? (value === null ? "" : formatNumber(value, currency))}
        onChange={(event) => type(event.currentTarget)}
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => event.key === "Enter" && onEnter?.()}
      />
    </span>
  );
  if (!showLabel && !help) return field;
  return (
    <div className={u.field}>
      {showLabel && (
        <label className={u.label} htmlFor={id}>
          {label}
        </label>
      )}
      {field}
      {help && (
        <p className={u.help} id={`${id}-help`}>
          {help}
        </p>
      )}
    </div>
  );
}

/** Percentages and weights: both are stored as hundredths and accept comma or point. */
export function DecimalInput({
  label,
  value,
  suffix,
  max,
  comma,
  placeholder,
  onChange,
  onFocus,
}: {
  label: string;
  value: number | null;
  suffix: string;
  max: number;
  comma: boolean;
  placeholder?: string;
  onChange: (value: number) => void;
  onFocus?: () => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <span className={u.box} data-figure>
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-label={label}
        placeholder={placeholder}
        value={draft ?? (value === null ? "" : formatHundredths(value, comma))}
        onFocus={onFocus}
        onChange={(event) => {
          setDraft(event.currentTarget.value);
          onChange(parseHundredths(event.currentTarget.value, max));
        }}
        onBlur={() => setDraft(null)}
      />
      <span aria-hidden="true">{suffix}</span>
    </span>
  );
}

export function Stepper({
  label,
  less,
  more,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  less: string;
  more: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <span className={u.stepper} role="group" aria-label={label}>
      <button
        type="button"
        className={u.icon}
        aria-label={less}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus size={16} />
      </button>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={label}
        value={draft ?? value}
        onChange={(event) => {
          const text = event.currentTarget.value.replace(/\D/g, "").slice(0, String(max).length);
          setDraft(text);
          if (text) onChange(clampInt(Number(text), min, max));
        }}
        onBlur={() => setDraft(null)}
      />
      <button
        type="button"
        className={u.icon}
        aria-label={more}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus size={16} />
      </button>
    </span>
  );
}

export function Select({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <span className={u.select}>
      <select aria-label={label} value={value} onChange={(event) => onChange(event.currentTarget.value)}>
        {children}
      </select>
      <ChevronDown size={18} />
    </span>
  );
}

/** A short row of choices where exactly one is active. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  fit,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
  fit?: boolean;
}) {
  return (
    <div
      ref={slide}
      className={u.seg}
      role="group"
      aria-label={label}
      data-size={fit ? "fit" : undefined}
    >
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** `pressed` is left out when the chip acts at once instead of staying selected. */
export function Chip({
  pressed,
  onClick,
  label,
  children,
}: {
  pressed?: boolean;
  onClick: MouseEventHandler<HTMLButtonElement>;
  label?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={u.chip}
      aria-pressed={pressed}
      aria-label={label}
      onClick={onClick}
    >
      <span>{children}</span>
    </button>
  );
}

export function Switch({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className={u.switch}>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      {children}
    </label>
  );
}
