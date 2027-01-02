"use client";

import { Play, Square } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import u from "@/components/ui/ui.module.css";
import { film, type Frame } from "@/content/films";
import { preset, type ExampleId } from "@/content/presets";
import type { Bill } from "@/lib/calculator/types";
import type { Dict, Locale } from "@/lib/i18n";
import s from "./film.module.css";

/** The control with this name. Given two names, it looks for the second one inside the first. */
function find(stage: Element, at: readonly string[]): Element | undefined {
  if (!at.length) return undefined;
  const control = at.reduce<Element | undefined>(
    (scope, name) =>
      [...(scope?.querySelectorAll("[role=group], button, input, label, small, dt") ?? [])].find(
        (element) => (element.getAttribute("aria-label") ?? element.textContent) === name,
      ),
    stage,
  );
  return control instanceof HTMLLabelElement ? (control.control ?? control) : control;
}

/** Where the fingertip goes: the thumb of a slider, clear of the digits in a field, low on a button. */
function aim(stage: Element, control: Element): [x: number, y: number] {
  const from = stage.getBoundingClientRect();
  const { left, top, width, height } = control.getBoundingClientRect();
  let along = width * 0.62;
  if (control instanceof HTMLInputElement) {
    if (control.type === "text") along = width * 0.3;
    if (control.type === "range") along = 8 + ((width - 16) * control.valueAsNumber) / Number(control.max);
  }
  return [left - from.left + along, top - from.top + height * 0.7];
}

/** How much of the screen the navigation covers, in pixels. */
const NAV = 64;

/** Only one film runs at a time, so starting one ends the other. */
let endOther = () => {};

/**
 * An example for the visitor to change, and the film that shows how inside `stage`. The film ends on
 * the complete example. Whoever touches a control before that carries on from what they see.
 */
export function useFilm<Stage extends HTMLElement>(id: ExampleId, locale: Locale) {
  const stage = useRef<Stage>(null);
  const [own, setOwn] = useState(() => preset(id, locale));
  const [reel, setReel] = useState<{ frames: Frame[]; i: number } | null>(null);
  /**
   * Played once, or already touched. From then on it only starts when asked to. Not a state: drawing
   * again on focus would undo what someone typed while the page was still loading.
   */
  const seen = useRef(false);
  const frame = reel?.frames[reel.i];
  const running = reel !== null;

  function play() {
    if (!stage.current) return;
    endOther();
    endOther = () => setReel(null);
    // Rows come and go while the hand works. Every part keeps its height, so nothing jumps.
    for (const part of stage.current.querySelectorAll<HTMLElement>("[data-part]")) {
      part.style.minHeight = `${part.getBoundingClientRect().height}px`;
    }
    seen.current = true;
    setOwn(preset(id, locale));
    setReel({ frames: film(id, locale), i: 0 });
  }

  /** The visitor's changes. During a film they apply to what it shows, and end it. */
  function update(change: (bill: Bill) => Bill) {
    seen.current = true;
    setOwn((bill) => change(frame?.bill ?? bill));
    setReel(null);
  }

  /** Entering a field is enough to take over: nobody can type while the hand is typing too. */
  function onFocus() {
    seen.current = true;
    if (frame) update((bill) => bill);
  }

  useEffect(() => {
    if (!running) return;
    const parts = stage.current!.querySelectorAll<HTMLElement>("[data-part]");
    return () => parts.forEach((part) => part.style.removeProperty("min-height"));
  }, [running]);

  // The first time its first control is well in view, it starts by itself.
  const begin = useEffectEvent(() => {
    if (!seen.current) play();
  });
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        clearTimeout(timer);
        if (entries.at(-1)!.isIntersecting) timer = window.setTimeout(() => begin(), 350);
      },
      { rootMargin: "-12% 0px -30% 0px" },
    );
    const watch = () => {
      const first = stage.current && find(stage.current, film(id, locale)[1].at);
      if (first) observer.observe(first);
    };
    // Keyboards and screen readers send none of these, and nothing should change under them.
    const off = new AbortController();
    for (const type of ["pointerdown", "pointermove", "wheel"]) {
      addEventListener(type, watch, { once: true, passive: true, signal: off.signal });
    }
    return () => {
      off.abort();
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [id, locale]);

  useEffect(() => {
    if (!reel) return;
    const { frames, i } = reel;
    const { at, hand, ms } = frames[i];
    let timer = 0;
    const run = () => {
      timer = window.setTimeout(
        () => setReel(i + 1 < frames.length ? { frames, i: i + 1 } : null),
        ms,
      );
    };
    // The hand goes ahead and waits there until the reader has come that far. What they have already
    // scrolled past is done at once. The root is tall enough to notice a jump over the control too.
    const control = hand === "going" ? find(stage.current!, at) : undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const { isIntersecting, boundingClientRect } = entries.at(-1)!;
        if (!isIntersecting) return;
        observer.disconnect();
        if (boundingClientRect.top > NAV) return run();
        const next = frames.findIndex((frame, k) => k > i && frame.hand === "going");
        setReel({ frames, i: next < 0 ? frames.length - 1 : next });
      },
      { rootMargin: "99999px 0px -40px 0px" },
    );
    if (control) observer.observe(control);
    else run();
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [reel]);

  return {
    stage,
    /** What the screen shows. */
    bill: frame?.bill ?? own,
    /** What opens in the calculator: the complete example, even while the film is still busy. */
    own,
    update,
    frame,
    play,
    /** Not in the first moment: that click was still meant for Play, or it was a double click. */
    stop() {
      if (reel?.i) setReel(null);
    },
    onFocus,
  };
}

export function PlayButton({
  t,
  frame,
  play,
  stop,
}: { t: Dict } & Pick<ReturnType<typeof useFilm>, "frame" | "play" | "stop">) {
  const Icon = frame ? Square : Play;
  return (
    <button type="button" className={`${u.btn} ${s.play}`} onClick={frame ? stop : play}>
      <Icon size={16} fill="currentColor" />
      {frame ? t.film.stop : t.film.play}
    </button>
  );
}

/** A pixel hand with a zebra's cuff. It keeps pointing at its control, also while that one moves. */
export function Hand({ at, hand }: Pick<Frame, "at" | "hand">) {
  const sprite = useRef<HTMLSpanElement>(null);
  const spot = useRef<[x: number, y: number]>(null);

  useEffect(() => {
    const { style, parentElement: stage } = sprite.current!;
    const control = find(stage!, at);
    if (!control) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let last = performance.now();
    let frame = requestAnimationFrame(function follow(now) {
      const goal = aim(stage!, control);
      const left = still ? 0 : Math.exp(Math.min(0, last - now) / 110);
      // The first time it comes in from below.
      const from = spot.current ?? [goal[0] + 40, goal[1] + 90];
      spot.current = [goal[0] + (from[0] - goal[0]) * left, goal[1] + (from[1] - goal[1]) * left];
      style.transform = `translate(${spot.current.map((n) => `${Math.round(n)}px`).join()})`;
      last = now;
      frame = requestAnimationFrame(follow);
    });
    return () => cancelAnimationFrame(frame);
  }, [at]);

  return (
    <span
      ref={sprite}
      className={s.hand}
      data-gone={!at.length || undefined}
      data-pressing={hand === "pressing" || undefined}
      aria-hidden="true"
    >
      <svg width="36" height="58" viewBox="-1 -6 18 29" shapeRendering="crispEdges">
        <path
          className={s.rays}
          d="M5-5h2v3h-2zM1-3h1v1h-1zM2-2h1v1h-1zM10-3h1v1h-1zM9-2h1v1h-1zM-1 1h2v1h-2zM11 1h2v1h-2z"
        />
        <path
          className={s.outline}
          d="M5 0h2v23h-2zM4 1h1v22h-1zM7 1h1v22h-1zM8 4h2v19h-2zM10 5h3v18h-3zM13 6h2v17h-2zM1 7h2v4h-2zM15 7h1v5h-1zM0 8h1v2h-1zM3 8h1v15h-1zM2 11h1v2h-1z"
        />
        <path
          className={s.skin}
          d="M5 1h2v14h-2zM8 5h2v10h-2zM11 6h2v9h-2zM14 7h1v1h-1zM1 8h2v2h-2zM7 8h1v7h-1zM10 8h1v7h-1zM13 8h1v6h-1zM3 9h1v4h-1zM14 9h1v3h-1zM2 10h1v1h-1zM4 11h1v3h-1zM4 16h10v2h-10zM4 20h10v2h-10z"
        />
      </svg>
    </span>
  );
}
