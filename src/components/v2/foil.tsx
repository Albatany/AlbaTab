"use client";

import { useEffect, useRef } from "react";
import s from "./foil.module.css";

/** Tilting a phone this far from how it is usually held moves the light all the way. */
const REACH = 28;
const HELD = 45;
/** The sensor reports 60 times a second. The light glides, so a third of that is plenty. */
const PACE = 50;
const limit = (value: number) => Math.min(1, Math.max(-1, value)).toFixed(2);

/**
 * Light on the gold of a receipt: a thin frame and the ring around the crest. A mouse moves it through
 * <Tilt>, a phone by being tilted. Where a phone would have to ask for that, like an iPhone, it does
 * not ask: the light passes once when the receipt appears.
 */
export function Foil() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = ref.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm || matchMedia("(hover: hover)").matches) return;
    let last = -PACE;
    const turn = ({ beta, gamma, timeStamp }: DeviceOrientationEvent) => {
      if (beta === null || gamma === null || timeStamp - last < PACE) return;
      last = timeStamp;
      node.style.setProperty("--x", limit(gamma / REACH));
      node.style.setProperty("--y", limit((beta - HELD) / REACH));
      node.style.setProperty("--lit", "1");
    };
    // The sensor is only awake while the receipt is on the screen. Every phone page holds a second
    // one that never is.
    const observer = new IntersectionObserver((entries) => {
      removeEventListener("deviceorientation", turn);
      if (entries.at(-1)!.isIntersecting) addEventListener("deviceorientation", turn);
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      removeEventListener("deviceorientation", turn);
    };
  }, []);

  return (
    <span ref={ref} className={s.foil} aria-hidden="true">
      <span className={s.frame}>
        <span />
      </span>
      <span className={s.crest}>
        <span />
      </span>
    </span>
  );
}
