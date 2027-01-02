import type { ReactNode } from "react";
import { still } from "@/components/ui/motion";
import { tap } from "@/lib/v2/haptics";
import { play } from "@/lib/v2/sfx";
import s from "./paper.module.css";

/** How fast a receipt comes out, in pixels per millisecond, and the shortest and longest it may take. */
const SPEED = 1.5;
const [QUICK, SLOW] = [520, 900];

function feed(slot: HTMLElement | null) {
  if (!slot || still()) return;
  let timer: ReturnType<typeof setTimeout>;
  // The sheet opens right after this, still out of sight. Only then does the receipt have a height.
  const frame = requestAnimationFrame(() => {
    const time = Math.round(Math.min(SLOW, Math.max(QUICK, slot.offsetHeight / SPEED)));
    slot.style.setProperty("--time", `${time}ms`);
    slot.dataset.printing = "";
    play("paper");
    timer = setTimeout(() => delete slot.dataset.printing, time + 400);
  });
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  };
}

/** Lets a receipt come out of the top of the sheet that opens with it, the way a till prints it. */
export function PaperFeed({ children }: { children: ReactNode }) {
  return (
    <div ref={feed} className={s.slot}>
      <div>{children}</div>
    </div>
  );
}

/**
 * Tears a receipt off and lets it drop, while the fresh one is in place behind it already. On a phone,
 * where the receipt is not on the page, a copy of it is held up for the occasion.
 */
export function tearOff(paper: Element | null | undefined) {
  tap("tear");
  play("tear");
  const calm = still();
  // The button for a new bill is at the end of the old one, and the new one starts at the top.
  requestAnimationFrame(() => scrollTo({ top: 0, behavior: calm ? "instant" : "smooth" }));
  if (calm || !(paper instanceof HTMLElement)) return;
  const box = paper.getBoundingClientRect();
  const sheet = document.createElement("div");
  sheet.className = s.torn;
  sheet.inert = true;
  sheet.append(paper.cloneNode(true));
  if (box.width) {
    sheet.style.cssText = `top: ${box.top}px; left: ${box.left}px; width: ${box.width}px`;
  } else sheet.dataset.held = "";
  document.body.append(sheet);
  const fall = sheet.animate(
    [
      { transform: "none", easing: "cubic-bezier(0.4, 0, 0.7, 1)" },
      // Held at the right corner, the left side gives first.
      { offset: 0.36, transform: "rotate(-3.5deg)", easing: "cubic-bezier(0.5, 0, 0.9, 0.5)" },
      { offset: 0.9, opacity: 1 },
      { transform: "translate(-2rem, 70vh) rotate(-11deg)", opacity: 0 },
    ],
    { duration: 450, delay: box.width ? 0 : 160 },
  );
  fall.finished.finally(() => sheet.remove()).catch(() => {});
}
