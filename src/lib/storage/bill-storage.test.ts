import { describe, expect, it } from "vitest";
import { createBill } from "@/lib/bill/state";
import { loadBill, saveBill, STORAGE_KEY, TTL_MS } from "./bill-storage";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const NOW = 1_798_000_000_000;

function memory(initial?: string) {
  const data = new Map(initial === undefined ? [] : [[STORAGE_KEY, initial]]);
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

const bill = { ...createBill("2026-12-25"), amount: 150_000 };

function savedAgo(ms: number) {
  const store = memory();
  saveBill(store, bill, NOW - ms);
  return store;
}

describe("48 hour session", () => {
  it("uses exactly 172,800,000 ms", () => {
    expect(TTL_MS).toBe(172_800_000);
  });

  it.each([
    ["just now", 0],
    ["47h59m ago", 47 * HOUR + 59 * MINUTE],
    ["exactly 48h ago", 48 * HOUR],
  ])("restores a bill saved %s", (_, ago) => {
    const store = savedAgo(ago);
    expect(loadBill(store, NOW)).toEqual({ status: "ok", bill });
    expect(store.data.size).toBe(1);
  });

  it.each([
    ["48h and 1 ms ago", 48 * HOUR + 1],
    ["48h01m ago", 48 * HOUR + MINUTE],
    ["a month ago", 720 * HOUR],
  ])("expires and removes a bill saved %s", (_, ago) => {
    const store = savedAgo(ago);
    expect(loadBill(store, NOW)).toEqual({ status: "expired" });
    expect(store.data.size).toBe(0);
    expect(loadBill(store, NOW)).toEqual({ status: "empty" });
  });

  it("keeps a bill when the device clock was turned back", () => {
    expect(loadBill(savedAgo(-5 * HOUR), NOW).status).toBe("ok");
  });

  it("slides forward with activity", () => {
    const store = savedAgo(47 * HOUR);
    saveBill(store, bill, NOW);
    expect(loadBill(store, NOW + 47 * HOUR).status).toBe("ok");
  });
});

describe("damaged storage", () => {
  it.each([
    ["broken JSON", '{"version":1,'],
    ["a different shape", '"hello"'],
    ["null", "null"],
    ["an older schema", JSON.stringify({ version: 0, lastActiveAt: NOW, state: bill })],
    ["a newer bill version", JSON.stringify({ version: 1, lastActiveAt: NOW, state: { ...bill, version: 2 } })],
    ["no timestamp", JSON.stringify({ version: 1, state: bill })],
    ["a text timestamp", JSON.stringify({ version: 1, lastActiveAt: "today", state: bill })],
  ])("recovers from %s", (_, raw) => {
    const store = memory(raw);
    expect(loadBill(store, NOW)).toEqual({ status: "corrupt" });
    expect(store.data.size).toBe(0);
  });

  it("keeps working when the browser blocks storage", () => {
    const blocked = () => {
      throw new Error("SecurityError");
    };
    const store = { getItem: blocked, setItem: blocked, removeItem: blocked };
    expect(loadBill(store, NOW)).toEqual({ status: "empty" });
    expect(saveBill(store, bill, NOW)).toBe(false);
  });
});
