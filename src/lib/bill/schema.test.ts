import { describe, expect, it } from "vitest";
import { computeBill } from "@/lib/calculator/compute";
import { sanitizeBill } from "./schema";
import { createBill } from "./state";

const people = [{ id: "p1" }, { id: "p2" }];

describe("sanitizeBill", () => {
  it.each([null, undefined, 1, "bill", [], {}, { version: 2, people }, { version: 1 }, { version: 1, people: [] }, { version: 1, people: [{ id: "x" }] }])(
    "rejects %j",
    (input) => {
      expect(sanitizeBill(input)).toBeNull();
    },
  );

  it("keeps a valid bill as it is", () => {
    const bill = createBill("2026-12-25");
    expect(sanitizeBill(JSON.parse(JSON.stringify(bill)))).toEqual(bill);
  });

  it("fills in whatever is missing", () => {
    const bill = sanitizeBill({ version: 1, people: [{ id: "p1", name: "Andi" }] })!;
    expect(bill.people).toHaveLength(2);
    expect(bill.currency).toBe("IDR");
    expect(bill.people[0].weight).toBe(100);
  });

  it("repairs hostile numbers", () => {
    const bill = sanitizeBill({
      version: 1,
      amount: -50,
      service: 1e9,
      tax: "10",
      people: [{ id: "p1", weight: Number.NaN, percent: 1e99, paid: Number.POSITIVE_INFINITY }, people[1]],
      items: [{ id: "i1", price: 1e30, qty: -4, shares: { p1: -1, p2: 5_000, p9: 1, __proto__: 1 } }],
      rounding: { step: 7 },
    })!;
    expect([bill.amount, bill.service, bill.tax, bill.rounding.step]).toEqual([0, 10_000, 0, 0]);
    expect(bill.people[0]).toMatchObject({ weight: 0, percent: 10_000, paid: 0 });
    expect(bill.items[0]).toMatchObject({ price: 9_999_999_999, qty: 1, shares: { p2: 99 } });
    expect(Number.isSafeInteger(computeBill({ ...bill, mode: "items" }).grandTotal)).toBe(true);
  });

  it("drops duplicate ids and unknown options", () => {
    const bill = sanitizeBill({
      version: 1,
      mode: "roulette",
      currency: "BTC",
      taxBase: 3,
      people: [...people, { id: "p1", name: "copy" }],
    })!;
    expect(bill.people).toHaveLength(2);
    expect([bill.mode, bill.currency, bill.taxBase]).toEqual(["equal", "IDR", "net"]);
  });

  it("strips control characters, text direction tricks and broken emoji", () => {
    const [person] = sanitizeBill({
      version: 1,
      people: [{ id: "p1", name: "An\u202edi\n\u0007 \ud83e" }, people[1]],
    })!.people;
    expect(person.name.trim()).toBe("An di");
    expect(person.name).not.toMatch(/[\p{Cc}\p{Cs}\u202e]/u);
    expect(() => encodeURIComponent(person.name)).not.toThrow();
  });

  it("limits how much a link can carry", () => {
    const bill = sanitizeBill({
      version: 1,
      title: "x".repeat(500),
      people: Array.from({ length: 500 }, (_, i) => ({ id: `p${i + 1}` })),
      items: Array.from({ length: 900 }, (_, i) => ({ id: `i${i + 1}` })),
      fees: Array.from({ length: 90 }, (_, i) => ({ id: `f${i + 1}` })),
    })!;
    expect([bill.title.length, bill.people.length, bill.items.length, bill.fees.length]).toEqual([
      60, 60, 200, 10,
    ]);
  });

  it("ignores a payer who is not at the table", () => {
    const bill = sanitizeBill({
      version: 1,
      people: [{ id: "p1", paidBy: "p1" }, { id: "p2", paidBy: "p7" }],
    })!;
    expect(bill.people.map((p) => p.paidBy)).toEqual([null, null]);
  });
});
