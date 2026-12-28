"use client";

import { useEffect, useRef, useState } from "react";
import { Belang } from "./belang";
import { formatMoney } from "@/lib/calculator/money";
import type { CurrencyCode } from "@/lib/calculator/types";

/** As long as --slow, so numbers and the controls around them settle together. */
const TIME = 420;

/** Numbers on their way to new ones, which lets the eye follow what a change did. */
function useGlide(target: readonly number[]): readonly number[] {
  const [shown, setShown] = useState(target);
  const latest = useRef(target);
  const key = target.join();

  useEffect(() => {
    const from = latest.current;
    if (from.join() === key) return;
    const to = key.split(",").map(Number);
    const time = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : TIME;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const left = (1 - Math.min(1, Math.max(0, now - start) / time)) ** 4;
      // Whoever joins grows from nothing, whoever leaves shrinks away before the list gets shorter.
      latest.current = Array.from({ length: left ? Math.max(from.length, to.length) : to.length })
        .map((_, i) => [from[i] ?? 0, to[i] ?? 0])
        .map(([begin, end]) => Math.round(end + (begin - end) * left));
      setShown(latest.current);
      if (left > 0) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [key]);

  return shown;
}

export function GlidingAmount({ value, currency }: { value: number; currency: CurrencyCode }) {
  return formatMoney(useGlide([value])[0], currency);
}

export function GlidingBelang({ shares, size }: Parameters<typeof Belang>[0]) {
  return <Belang shares={useGlide(shares)} size={size} />;
}
