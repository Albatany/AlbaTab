"use client";

import { useLayoutEffect, useRef } from "react";
import { pace, still } from "@/components/ui/motion";
import s from "./rolling.module.css";

/** The same as --glide. */
const TURN = { duration: 480, easing: "cubic-bezier(0.25, 0.5, 0, 1)" };
/** When the wheels go again, a little after they have come to rest. */
const TIME = 560;
/** While a slider is dragged, amounts that turn already get a new goal this often, in milliseconds. */
const PACE = 140;
const WHEEL = "0\n1\n2\n3\n4\n5\n6\n7\n8\n9";
const isDigit = (sign: string | undefined) => /^\d$/.test(sign ?? "");
/** One digit is a tenth of the wheel, whatever the line height is. */
const at = (digit: string) => `translateY(${Number(digit) * -10}%)`;

interface Change {
  /** What the amount still shows. */
  before: string;
  text: string;
}

const changes = new Map<HTMLElement, Change>();
let planned = false;
let later: ReturnType<typeof setTimeout> | undefined;
let last = 0;
const timers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();
const turning = new WeakMap<HTMLElement, Animation>();

function rest(node: HTMLElement) {
  delete node.dataset.rolling;
  node.lastElementChild!.replaceChildren();
}

/** Lays wheels over an amount, as far as there are none yet. Returns those that have to turn. */
function wheelsOf([node, { before, text }]: [HTMLElement, Change]): {
  wheel: HTMLElement;
  digit: string;
}[] {
  const box = node.lastElementChild!;
  const old = [...before].reverse();
  const signs = [...text].reverse();
  // From the right, so the rupiah stay with the rupiah when the amount gets longer.
  const places = [...box.children].reverse();
  places.slice(signs.length).forEach((place) => place.remove());
  return signs.flatMap((sign, i) => {
    let place = places[i];
    if (!place || Boolean(place.firstElementChild) !== isDigit(sign)) {
      const fresh = document.createElement("span");
      if (isDigit(sign)) {
        const wheel = fresh.appendChild(document.createElement("span"));
        wheel.textContent = WHEEL;
        wheel.style.transform = at(isDigit(old[i]) ? old[i] : "0");
      }
      if (place) place.replaceWith(fresh);
      else box.prepend(fresh);
      place = fresh;
    }
    const wheel = place.firstElementChild as HTMLElement | null;
    if (!wheel && place.textContent !== sign) place.textContent = sign;
    return wheel && wheel.style.transform !== at(sign) ? [{ wheel, digit: sign }] : [];
  });
}

/**
 * All amounts of one change turn together, so the page is measured once and not once for each. These
 * are animations and no transitions: a transition reports to the page for every single wheel, which
 * is what a slider on a slow phone has no time for.
 */
function roll() {
  planned = false;
  const due = performance.now() - last >= PACE;
  const turns = [...changes].filter(([node]) => due || !("rolling" in node.dataset));
  for (const [node] of turns) changes.delete(node);
  if (changes.size) {
    later ??= setTimeout(() => {
      later = undefined;
      roll();
    }, PACE);
  }
  if (!turns.length) return;
  last = performance.now();

  const calm = still();
  const seen = turns.filter(
    ([node]) => !calm && node.offsetParent && node.getBoundingClientRect().top < innerHeight,
  );
  for (const turn of turns) if (!seen.includes(turn)) rest(turn[0]);
  if (seen.length) pace();

  const wheels = seen.flatMap(wheelsOf).map(({ wheel, digit }) => ({
    wheel,
    to: at(digit),
    // Still on its way from an earlier change: go on from where it is now.
    from:
      turning.get(wheel)?.playState === "running"
        ? getComputedStyle(wheel).transform
        : wheel.style.transform,
  }));
  for (const { wheel, from, to } of wheels) {
    turning.get(wheel)?.cancel();
    wheel.style.transform = to;
    turning.set(wheel, wheel.animate({ transform: [from, to] }, TURN));
  }
  for (const [node] of seen) {
    if (!("rolling" in node.dataset)) node.dataset.rolling = "";
    clearTimeout(timers.get(node));
    timers.set(node, setTimeout(rest, TIME, node));
  }
}

/**
 * Wraps an amount so that its digits roll to a new value like an odometer. Wheels only exist while
 * they turn: at rest this is plain text, for screen readers and the PNG alike. Every sign of the
 * figures font is equally wide, so nothing moves sideways.
 */
export function RollingCurrency({ children: text }: { children: string }) {
  const amount = useRef<HTMLSpanElement>(null);
  const shown = useRef(text);

  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = text;
    if (before === text) return;
    const node = amount.current!;
    changes.set(node, { before: changes.get(node)?.before ?? before, text });
    if (!planned) queueMicrotask(roll);
    planned = true;
  }, [text]);

  return (
    <span ref={amount} className={s.amount}>
      <span>{text}</span>
      <span className={s.wheels} aria-hidden="true" />
    </span>
  );
}
