"use client";

import type { PointerEvent, ReactNode } from "react";
import { flow } from "@/components/ui/motion";
import s from "./tilt.module.css";

/** Lines on the receipt make room for new ones. */
const paper = (card: HTMLElement | null) => flow(card?.firstElementChild as HTMLElement | null);

/** Leans the receipt towards a mouse pointer and lets light run over its foil. Touch stays flat. */
export function Tilt({ children }: { children: ReactNode }) {
  function lean(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const { style } = event.currentTarget;
    const box = event.currentTarget.getBoundingClientRect();
    style.setProperty("--x", (((event.clientX - box.left) / box.width) * 2 - 1).toFixed(3));
    style.setProperty("--y", (((event.clientY - box.top) / box.height) * 2 - 1).toFixed(3));
    style.setProperty("--lit", "1");
  }
  return (
    <div
      className={s.stage}
      onPointerMove={lean}
      onPointerLeave={(event) => event.currentTarget.removeAttribute("style")}
    >
      <div ref={paper} className={s.card}>
        {children}
      </div>
    </div>
  );
}
