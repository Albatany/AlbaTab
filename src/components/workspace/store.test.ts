import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createBill } from "@/lib/bill/state";
import { loadBill, saveBill } from "@/lib/storage/bill-storage";

const kept = new Map<string, string>();
const storage = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
  removeItem: (key: string) => void kept.delete(key),
};

beforeEach(() => {
  kept.clear();
  vi.resetModules();
  vi.useFakeTimers();
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("addEventListener", vi.fn());
  vi.stubGlobal("document", { addEventListener: vi.fn() });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Types a total before anything has asked for the saved bill, then lets the store save. */
async function typeEarly() {
  const { updateBill } = await import("./store");
  updateBill((bill) => ({ ...bill, amount: 90_000 }));
  vi.runAllTimers();
  const found = loadBill(storage, Date.now());
  if (found.status !== "ok") throw new Error(found.status);
  return found.bill;
}

it("keeps a total that was typed before the page was ready", async () => {
  const bill = await typeEarly();
  expect(bill.amount).toBe(90_000);
  expect(bill.date).not.toBe("");
});

it("puts early typing on top of the saved bill instead of losing either", async () => {
  saveBill(storage, { ...createBill("2026-12-28"), title: "Makan siang" }, Date.now());
  expect(await typeEarly()).toMatchObject({ title: "Makan siang", amount: 90_000 });
});
