"use client";

import { useSyncExternalStore } from "react";
import { dropUndo, toast } from "@/components/ui/toaster";
import { createBill, isPristine } from "@/lib/bill/state";
import type { Bill } from "@/lib/calculator/types";
import { loadBill, saveBill, STORAGE_KEY, TTL_MS } from "@/lib/storage/bill-storage";

const SAVE_DELAY = 300;

interface State {
  bill: Bill;
  saveFailed: boolean;
  /** Why the previous bill is gone, until the workspace has told the user. */
  notice: "expired" | "corrupt" | null;
  /** False for the empty bill from the server, until the visitor's own has been read. */
  ready: boolean;
}

/** What the server renders, so hydration always matches. The real bill is read right after. */
const SERVER: State = { bill: createBill(), saveFailed: false, notice: null, ready: false };

let state = SERVER;
let started = false;
let lastActive = 0;
/** A loaded example or shared bill that nobody has changed yet can be replaced without asking. */
let untouched = "";
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

/** Reading `localStorage` itself can throw, so every access happens inside bill-storage's guards. */
const storage = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
  removeItem: (key: string) => localStorage.removeItem(key),
};

function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function save() {
  clearTimeout(timer);
  timer = undefined;
  const saveFailed = !saveBill(storage, state.bill, lastActive);
  if (saveFailed !== state.saveFailed) set({ saveFailed });
}

/** Any interaction keeps the session alive for another 48 hours. */
function touch() {
  lastActive = Date.now();
  timer ??= setTimeout(save, SAVE_DELAY);
}

function restore() {
  const found = loadBill(storage, Date.now());
  lastActive = Date.now();
  const notice = found.status === "expired" || found.status === "corrupt" ? found.status : null;
  set({ bill: found.status === "ok" ? found.bill : createBill(today()), notice, ready: true });
  return found.status;
}

/** A tab left open for days goes through the same expiry as a reload. */
function checkExpiry() {
  if (Date.now() - lastActive > TTL_MS) restore();
}

function start() {
  if (started) return;
  started = true;
  if (restore() === "ok") touch();
  addEventListener("pointerdown", touch, { capture: true, passive: true });
  addEventListener("keydown", touch, { capture: true, passive: true });
  addEventListener("pagehide", () => timer && save());
  addEventListener("focus", checkExpiry);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (timer) save();
    } else checkExpiry();
  });
  addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY || event.key === null) restore();
  });
}

export function updateBill(change: (bill: Bill) => Bill) {
  // Someone can type before the saved bill is read. What they type belongs on top of it.
  start();
  const bill = change(state.bill);
  if (bill === state.bill) return;
  dropUndo();
  set({ bill });
  touch();
}

/** A removal that can be taken back until the bill changes again. */
export function offerUndo(change: (bill: Bill) => Bill, message: string, label: string) {
  const before = state.bill;
  updateBill(change);
  toast(message, { label, run: () => updateBill(() => before) });
}

/** Swaps in a complete bill: a new one, an example or a shared one. */
export function openBill(bill: Bill = createBill()) {
  start();
  const next = bill.date ? bill : { ...bill, date: today() };
  untouched = JSON.stringify(next);
  dropUndo();
  set({ bill: next });
  touch();
  save();
}

/** True when replacing the current bill would lose something the user typed. */
export function hasEdits(): boolean {
  start();
  return !isPristine(state.bill) && JSON.stringify(state.bill) !== untouched;
}

export const clearNotice = () => set({ notice: null });

function subscribe(listener: () => void) {
  listeners.add(listener);
  start();
  return () => void listeners.delete(listener);
}

/** Reads the saved bill the first time it is asked for, so a page never opens with an empty one. */
function current() {
  start();
  return state;
}

export const useWorkspace = () => useSyncExternalStore(subscribe, current, () => SERVER);
