"use client";

import type { MouseEvent, ReactNode } from "react";
import { tap } from "@/lib/v2/haptics";
import { play } from "@/lib/v2/sfx";
import s from "./settled.module.css";

/** When the stamp hits the paper, see settled.module.css. */
const IMPACT = 120;

/**
 * A payer's line on the receipt with its LUNAS stamp. In the calculator it is a button, in the PNG
 * and on a shared receipt a plain line.
 */
export function SettledRow({
  className,
  name,
  settled,
  stamp,
  onToggle,
  children,
}: {
  className: string;
  name: ReactNode;
  settled: boolean;
  /** What the stamp says. */
  stamp: string;
  onToggle?: () => void;
  /** The amount. */
  children: ReactNode;
}) {
  if (!onToggle) {
    return (
      <p className={className}>
        {name}
        {settled && (
          <b className={s.stamp} data-on="">
            {stamp}
          </b>
        )}
        {children}
      </p>
    );
  }

  function press({ currentTarget }: MouseEvent<HTMLButtonElement>) {
    onToggle!();
    if (settled) return;
    // Only a stamp somebody places comes down with a thud. Saved ones are simply there.
    currentTarget.dataset.hit = "";
    setTimeout(() => {
      tap("stamp");
      play("stamp");
    }, IMPACT);
  }

  return (
    <button type="button" className={`${className} ${s.row}`} aria-pressed={settled} onClick={press}>
      {name}
      <b className={s.stamp} data-on={settled || undefined} aria-hidden="true">
        {stamp}
      </b>
      {children}
      <span className="sr-only">{stamp}</span>
    </button>
  );
}
