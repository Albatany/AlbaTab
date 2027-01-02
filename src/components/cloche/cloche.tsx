"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Segmented } from "@/components/ui/inputs";
import u from "@/components/ui/ui.module.css";
import { personName } from "@/lib/bill/summary";
import type { Bill } from "@/lib/calculator/types";
import type { Dict } from "@/lib/i18n";
import { tap } from "@/lib/v2/haptics";
import { play } from "@/lib/v2/sfx";
import s from "./cloche.module.css";

const STAKES = ["bill", "tip", "round", "fun"] as const;
const TICKS = 24;

/** Every name has exactly the same chance, which `% n` alone would not give. */
function randomIndex(n: number): number {
  const limit = Math.floor(2 ** 32 / n) * n;
  const box = new Uint32Array(1);
  do crypto.getRandomValues(box);
  while (box[0] >= limit);
  return box[0] % n;
}

interface Props {
  bill: Bill;
  /** What rounding left over or short. Without any there is nothing to cover. */
  surplus: number;
  t: Dict;
  onApply: (id: string) => void;
  onClose: () => void;
}

/** Bill roulette: names run past under the lid, the lid lifts, somebody pays. */
export default function Cloche({ open, ...props }: Props & { open: boolean }) {
  return (
    <Dialog open={open} onClose={props.onClose} label={props.t.cloche.title}>
      <Round {...props} />
    </Dialog>
  );
}

function Round({ bill, surplus, t, onApply, onClose }: Props) {
  const { people } = bill;
  const [stake, setStake] = useState<(typeof STAKES)[number]>("bill");
  const [phase, setPhase] = useState<"closed" | "spinning" | "open">("closed");
  const [shown, setShown] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const name = personName(people[shown] ?? people[0], t);
  const canApply = phase === "open" && stake === "bill";

  useEffect(() => () => clearTimeout(timer.current), []);

  function lift() {
    setPhase("open");
    tap("cloche");
    play("cloche");
  }

  function spin() {
    const winner = randomIndex(people.length);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(winner);
      lift();
      return;
    }
    setPhase("spinning");
    // Runs through the names in order and slows down until it stops on the winner.
    const tick = (left: number) => {
      setShown((((winner - left) % people.length) + people.length) % people.length);
      if (left === 0) timer.current = setTimeout(lift, 420);
      else timer.current = setTimeout(() => tick(left - 1), 45 + 210 * (1 - left / TICKS) ** 3);
    };
    tick(TICKS);
  }

  return (
    <>
      <button
        type="button"
        className={`${u.icon} ${s.close}`}
        aria-label={t.actions.close}
        onClick={onClose}
      >
        <X size={22} />
      </button>
      <h2>{t.cloche.title}</h2>

      <div className={s.stage} data-phase={phase} aria-hidden="true">
        {/* Rendered for AlbaTab: strip lights give the silver its zebra stripes. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/cloche-plate.webp" width={770} height={386} alt="" />
        <b className={s.card}>{name}</b>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/cloche-lid.webp" width={770} height={386} alt="" className={s.lid} />
      </div>

      <div className={s.outcome}>
        {phase === "spinning" && <p aria-hidden="true">{name}</p>}
        <div role="status">
          {phase === "spinning" && <span className="sr-only">{t.cloche.spinning}</span>}
          {phase === "open" && (
            <>
              <p>{t.cloche.result(name)}</p>
              <p>{t.cloche.outcome[stake]}</p>
            </>
          )}
        </div>
      </div>

      <div className={u.field}>
        <p className={u.label}>{t.cloche.stake}</p>
        <Segmented
          label={t.cloche.stake}
          value={stake}
          options={STAKES.filter((key) => key !== "round" || surplus).map((key) => [
            key,
            t.cloche.stakes[key],
          ])}
          onChange={setStake}
        />
      </div>

      <div className={u.actions}>
        <button
          type="button"
          className={u.btn}
          data-kind={canApply ? undefined : "primary"}
          disabled={phase === "spinning"}
          onClick={spin}
        >
          {phase === "open" ? t.cloche.again : t.cloche.spin}
        </button>
        {canApply && (
          <button
            type="button"
            className={u.btn}
            data-kind="primary"
            onClick={() => {
              onClose();
              onApply(people[shown].id);
            }}
          >
            {t.cloche.apply}
          </button>
        )}
      </div>
    </>
  );
}
