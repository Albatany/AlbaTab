"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { still } from "@/components/ui/motion";

/** Whole art pixels, like the rest of the drawing. */
const HOP = [0, -2, -4, -2, 0].map((y) => ({ transform: `translateY(${y}px)` }));

/** Its drawing makes a small jump whenever it stands for something new. */
export function Hop({ on, children }: { on: string | number; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef(on);
  useEffect(() => {
    if (last.current === on) return;
    last.current = on;
    if (!still()) ref.current!.animate(HOP, { duration: 320, easing: "steps(4)" });
  }, [on]);
  return <span ref={ref}>{children}</span>;
}
