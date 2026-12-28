"use client";

import { X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import u from "./ui.module.css";

interface Toast {
  id: number;
  text: string;
  action?: { label: string; href?: string; run?: () => void };
}

/** A little longer than a message takes to leave, see ui.module.css. */
const LEAVING = 300;

let current: Toast | null = null;
let count = 0;
const listeners = new Set<() => void>();

function set(next: Toast | null) {
  current = next;
  listeners.forEach((listener) => listener());
}

export function toast(text: string, action?: Toast["action"]) {
  count += 1;
  set({ id: count, text, action });
}

/** Drops a pending "undo": it would also take back whatever was changed since. */
export function dropUndo() {
  if (current?.action?.run) set(null);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/**
 * Shows the latest message. A modal makes the rest of the page inert, so dialogs that can trigger
 * a message render their own <Toaster>.
 */
export function Toaster({ closeLabel }: { closeLabel: string }) {
  const shown = useSyncExternalStore(subscribe, () => current, () => null);
  const [held, setHeld] = useState(false);
  /** What is on screen: also a message on its way out. */
  const [seen, setSeen] = useState(shown);
  if (shown && shown !== seen) setSeen(shown);

  useEffect(() => {
    if (!shown || held) return;
    const timer = setTimeout(() => set(null), shown.action ? 10_000 : 6_000);
    return () => clearTimeout(timer);
  }, [shown, held]);

  useEffect(() => {
    if (shown) return;
    const timer = setTimeout(() => setSeen(null), LEAVING);
    return () => clearTimeout(timer);
  }, [shown]);

  const action = seen?.action;
  return (
    <div role="status">
      {seen && (
        <div
          key={seen.id}
          className={u.toast}
          data-leaving={!shown || undefined}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          <p>{seen.text}</p>
          {action?.href && (
            <a
              className={u.btn}
              href={action.href}
              target="_blank"
              rel="noreferrer"
              onClick={() => set(null)}
            >
              {action.label}
            </a>
          )}
          {action?.run && (
            <button
              type="button"
              className={u.btn}
              onClick={() => {
                action.run?.();
                set(null);
              }}
            >
              {action.label}
            </button>
          )}
          <button type="button" className={u.icon} aria-label={closeLabel} onClick={() => set(null)}>
            <X size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
