import type { CSSProperties } from "react";
import s from "./belang.module.css";

/**
 * The zebra stripe, and the only pattern in the product: every stripe is as wide as one person's
 * share of the bill. `shares` are basis points; people who pay nothing get no stripe.
 */
export function Belang({ shares, size }: { shares: readonly number[]; size?: "thin" }) {
  const visible = shares.filter((share) => share > 0);
  const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
  /** Where stripe `i` starts, which is also where the one before it ends. */
  const edge = (i: number) => `${((sum(visible.slice(0, i)) * 100) / sum(visible)).toFixed(2)}%`;
  const stops = visible.map(
    (_, i) => `var(--stripe-${i % 2 ? "paper" : "ink"}) ${edge(i)} ${edge(i + 1)}`,
  );
  return (
    <span
      aria-hidden="true"
      className={s.belang}
      data-size={size}
      style={
        stops.length
          ? ({ "--belang": `linear-gradient(90deg, ${stops.join(", ")})` } as CSSProperties)
          : undefined
      }
    />
  );
}
