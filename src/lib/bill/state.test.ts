import { describe, expect, it } from "vitest";
import { computeBill } from "@/lib/calculator/compute";
import type { Bill } from "@/lib/calculator/types";
import {
  addPeople,
  applyNames,
  createBill,
  createItem,
  isPristine,
  MAX_PEOPLE,
  parseNames,
  rebalance,
  removePerson,
  setCurrency,
  setMode,
  setPaidBy,
  setPercent,
  toggleLock,
  toggleShare,
  treatAll,
  updatePerson,
} from "./state";

const percents = (bill: Bill) => bill.people.map((p) => p.percent);
const names = (bill: Bill) => bill.people.map((p) => p.name);
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const table = (size: number) => addPeople(createBill(), Array(size - 2).fill(""));

describe("a fresh bill", () => {
  it("starts with two unnamed people and an equal split", () => {
    const bill = createBill("2026-12-25");
    expect(bill.people.map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(bill.mode).toBe("equal");
    expect(isPristine(bill)).toBe(true);
    expect(isPristine({ ...bill, amount: 1 })).toBe(false);
  });
});

describe("people", () => {
  it("adds and removes, but keeps between 2 and 60", () => {
    let bill = createBill();
    expect(removePerson(bill, "p1")).toBe(bill);
    bill = addPeople(bill, Array(100).fill(""));
    expect(bill.people).toHaveLength(MAX_PEOPLE);
    expect(removePerson(bill, "p5").people.some((p) => p.id === "p5")).toBe(false);
  });

  it("never reuses the number of someone still at the table", () => {
    const bill = addPeople(removePerson(table(4), "p2"), [""]);
    expect(bill.people.map((p) => p.id)).toEqual(["p1", "p3", "p4", "p5"]);
  });

  it("cleans up everything that pointed at a removed person", () => {
    let bill = setPaidBy(table(3), "p2", "p3");
    bill = { ...bill, items: [{ ...createItem("i1"), shares: { p1: 1, p3: 1 } }] };
    bill = removePerson(bill, "p3");
    expect(bill.people.find((p) => p.id === "p2")?.paidBy).toBeNull();
    expect(bill.items[0].shares).toEqual({ p1: 1 });
  });

  it("reads names from commas, lines, numbering and bullets", () => {
    expect(parseNames("Andi, Budi;Citra\n1. Dewi\n2) Eko\n- Fajar\n\n  Gita   Ayu ")).toEqual([
      "Andi", "Budi", "Citra", "Dewi", "Eko", "Fajar", "Gita Ayu",
    ]);
    expect(parseNames("  ,\n ")).toEqual([]);
  });

  it("cuts long names without breaking an emoji", () => {
    const [name] = parseNames("🦓".repeat(50));
    expect(name).toBe("🦓".repeat(40));
  });

  it("fills unnamed people first when names are pasted", () => {
    const bill = applyNames(updatePerson(table(3), "p1", { name: "Andi" }), ["Budi", "Citra", "Dewi"]);
    expect(names(bill)).toEqual(["Andi", "Budi", "Citra", "Dewi"]);
  });
});

describe("percentages", () => {
  it("stay at 100% while people come and go", () => {
    let bill = createBill();
    for (let i = 0; i < 20; i++) {
      bill = addPeople(bill, [""]);
      expect(sum(percents(bill))).toBe(10_000);
    }
    for (const { id } of bill.people.slice(3)) {
      bill = removePerson(bill, id);
      expect(sum(percents(bill))).toBe(10_000);
    }
  });

  it("move the others when one is changed", () => {
    const bill = setPercent(table(3), "p1", 5_000, []);
    expect(percents(bill)).toEqual([5_000, 2_500, 2_500]);
  });

  it("prefer to move people who were not edited recently", () => {
    let bill = setPercent(table(3), "p1", 5_000, []);
    bill = setPercent(bill, "p2", 3_000, ["p1"]);
    expect(percents(bill)).toEqual([5_000, 3_000, 2_000]);
  });

  it("give the remaining 60% to the others when Alice is locked at 40%", () => {
    let bill = setPercent(table(3), "p1", 4_000, []);
    bill = toggleLock(bill, "p1");
    bill = setPercent(bill, "p2", 5_000, []);
    expect(percents(bill)).toEqual([4_000, 5_000, 1_000]);
    bill = setPercent(bill, "p2", 9_000, []);
    expect(percents(bill)).toEqual([4_000, 9_000, 0]);
    expect(percents(rebalance(bill))).toEqual([4_000, 6_000, 0]);
  });

  it("can be off 100% only when everyone else is locked", () => {
    let bill = createBill();
    bill = toggleLock(bill, "p2");
    bill = setPercent(bill, "p1", 2_000, []);
    expect(sum(percents(bill))).toBe(7_000);
    expect(percents(rebalance(bill))).toEqual([5_000, 5_000]);
  });

  it("leave hosts out of the leftover split", () => {
    let bill = setMode(table(3), "treat");
    bill = updatePerson(bill, "p1", { treatValue: 100_000 });
    expect(bill.people[1].percent + bill.people[2].percent).toBe(10_000);
    bill = updatePerson(bill, "p1", { treatJoins: true });
    expect(sum(percents(bill))).toBe(10_000);
  });
});

describe("paid by", () => {
  it("never builds chains or circles", () => {
    let bill = setPaidBy(table(3), "p2", "p1");
    bill = setPaidBy(bill, "p1", "p3");
    expect(bill.people.map((p) => p.paidBy)).toEqual(["p3", "p3", null]);
    bill = setPaidBy(bill, "p3", "p1");
    expect(bill.people.map((p) => p.paidBy)).toEqual([null, "p1", "p1"]);
    expect(setPaidBy(bill, "p2", "p2").people[1].paidBy).toBeNull();
  });
});

describe("modes, items and currency", () => {
  it("opens the item list with one empty dish and carries its subtotal back", () => {
    let bill = setMode(createBill(), "items");
    expect(bill.items).toEqual([createItem("i1")]);
    bill = { ...bill, items: [{ ...bill.items[0], price: 45_000, qty: 2 }] };
    expect(setMode(bill, "equal").amount).toBe(90_000);
    // The dishes are newer than a total typed before them, so the bill keeps its size.
    expect(setMode({ ...bill, amount: 70_000 }, "equal").amount).toBe(90_000);
    const unpriced = { ...bill, amount: 70_000, items: [createItem("i1")] };
    expect(setMode(unpriced, "equal").amount).toBe(70_000);
  });

  it("lets one person treat everybody without changing the total", () => {
    const items = [{ ...createItem("i1"), price: 100_000, shares: { p2: 1 } }];
    const bill: Bill = { ...table(3), mode: "items", items, tax: 1_000 };
    const result = computeBill(treatAll(bill, "p3"));
    expect(result.grandTotal).toBe(computeBill(bill).grandTotal);
    expect(result.people.map((p) => p.total)).toEqual([0, 0, 110_000]);
  });

  it("returns a dish to the whole table when the last person is removed", () => {
    const item = toggleShare(createItem("i1"), "p1");
    expect(item.shares).toEqual({ p1: 1 });
    expect(toggleShare(item, "p1").shares).toEqual({});
  });

  it("keeps the visible number when the currency changes", () => {
    const rupiah: Bill = {
      ...createBill(),
      amount: 150,
      rounding: { step: 500, dir: "up" },
      discount: { kind: "percent", value: 1_000, cap: 20 },
    };
    const dollars = setCurrency(rupiah, "USD");
    expect([dollars.amount, dollars.discount.value, dollars.discount.cap]).toEqual([
      15_000, 1_000, 2_000,
    ]);
    expect(dollars.rounding.step).toBe(50);
    expect(setCurrency(dollars, "IDR")).toEqual(rupiah);
  });
});
