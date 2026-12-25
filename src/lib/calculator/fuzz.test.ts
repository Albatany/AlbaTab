import { describe, expect, it } from "vitest";
import { sanitizeBill } from "@/lib/bill/schema";
import { decodeBill, encodeBill } from "@/lib/share/codec";
import { computeBill } from "./compute";
import { CURRENCIES } from "./money";
import { TAX_BASES, type Bill, type CurrencyCode } from "./types";

/** Seeded, so a failure can be reproduced from the case number in the message. */
function random(seed: number) {
  let a = seed;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  return {
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    chance: (p: number) => next() < p,
    pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)],
  };
}

function randomBill(seed: number): Bill {
  const r = random(seed);
  const size = r.pick([2, 2, 3, 4, 5, 8, 13, 50]);
  const currency = r.pick(Object.keys(CURRENCIES)) as CurrencyCode;
  const amount = () => r.pick([0, r.int(1, 99), r.int(1, 999_999), r.int(1, 5_000_000_000)]);
  const id = () => `p${r.int(1, size)}`;

  return sanitizeBill({
    version: 1,
    currency,
    mode: r.pick(["equal", "items", "percent", "weight", "treat", "custom"]),
    treatSplit: r.pick(["equal", "percent", "weight"]),
    amount: amount(),
    people: Array.from({ length: size }, (_, i) => ({
      id: `p${i + 1}`,
      excluded: r.chance(0.2),
      percent: r.pick([0, r.int(0, 10_000)]),
      weight: r.pick([0, 50, 100, 150, 200, r.int(1, 9_900)]),
      fixed: r.chance(0.4) ? amount() : null,
      treatKind: r.pick(["amount", "percent"]),
      treatValue: r.chance(0.3) ? r.int(0, 2_000_000) : 0,
      treatJoins: r.chance(0.5),
      skips: ["drink", "alcohol"].filter(() => r.chance(0.2)),
      paidBy: r.chance(0.2) ? id() : null,
    })),
    items: Array.from({ length: r.int(0, 12) }, (_, i) => ({
      id: `i${i + 1}`,
      price: amount(),
      qty: r.int(1, 5),
      category: r.pick(["food", "drink", "alcohol"]),
      shares: Object.fromEntries(
        Array.from({ length: r.pick([0, 1, 1, 2, size]) }, () => [id(), r.pick([1, 1, 1, 2, 3])]),
      ),
    })),
    discount: r.pick([
      { kind: "percent", value: r.int(0, 10_000), cap: r.pick([0, r.int(1, 100_000)]) },
      { kind: "amount", value: amount() },
    ]),
    service: r.pick([0, 500, 700, 1_000, r.int(0, 10_000)]),
    tax: r.pick([0, 1_000, 1_100, r.int(0, 10_000)]),
    taxBase: r.pick(TAX_BASES),
    fees: Array.from({ length: r.int(0, 3) }, (_, i) => ({
      id: `f${i + 1}`,
      amount: r.int(0, 100_000),
      split: r.pick(["equal", "proportional"]),
    })),
    rounding: { step: r.pick([0, ...CURRENCIES[currency].steps]), dir: r.pick(["up", "nearest"]) },
    settle: true,
  })!;
}

/** Spreads the exact bill total over a few random payers so the settlement layer has work to do. */
function withPayers(bill: Bill, seed: number): Bill {
  const r = random(seed);
  let left = computeBill(bill).grandTotal;
  const people = bill.people.map((p) => {
    const paid = r.chance(0.4) ? r.int(0, left) : 0;
    left -= paid;
    return { ...p, paid };
  });
  people[0].paid += left;
  return { ...bill, people };
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe("4000 random bills", () => {
  it("never break a money invariant", { timeout: 30_000 }, () => {
    for (let seed = 1; seed <= 4_000; seed++) {
      const bill = withPayers(randomBill(seed), seed);
      const r = computeBill(bill);
      const label = `case ${seed} (${bill.mode})`;
      const { step, dir } = bill.rounding;

      // The non-negotiable one: nothing lost, nothing invented.
      expect(sum(r.people.map((p) => p.exact)) + r.unassigned, label).toBe(r.grandTotal);
      if (bill.mode !== "custom") expect(r.unassigned, label).toBe(0);

      expect(r.discount, label).toBeLessThanOrEqual(r.subtotal);
      expect(r.subtotal - r.discount + r.service + r.tax + r.fees, label).toBe(r.grandTotal);

      for (const p of r.people) {
        for (const value of [p.base, p.discount, p.service, p.tax, p.fees, p.exact, p.total]) {
          expect(Number.isSafeInteger(value) && value >= 0, label).toBe(true);
        }
      }

      // Nobody pays more than one unit extra for the same share of the table.
      if (bill.mode === "equal" || bill.mode === "weight") {
        const paid = new Map<number, number[]>();
        bill.people.forEach((p, i) => {
          const weight = bill.mode === "weight" ? p.weight : Number(!p.excluded);
          paid.set(weight, [...(paid.get(weight) ?? []), r.people[i].exact]);
        });
        for (const same of paid.values()) {
          expect(Math.max(...same) - Math.min(...same), `${label} spread`).toBeLessThanOrEqual(1);
        }
      }

      if (bill.mode !== "treat" && bill.mode !== "custom") {
        for (const key of ["discount", "service", "tax", "fees"] as const) {
          expect(sum(r.people.map((p) => p[key])), `${label} ${key}`).toBe(r[key]);
        }
        expect(sum(r.people.map((p) => p.base)), label).toBe(r.subtotal);
      }

      r.items.forEach((line, i) => {
        expect(sum(line.shares), label).toBe(line.total);
        const chosen = Object.keys(bill.items[i].shares);
        if (chosen.length) {
          bill.people.forEach((p, k) => {
            if (!chosen.includes(p.id)) expect(line.shares[k], label).toBe(0);
          });
        }
      });

      expect(sum(r.people.map((p) => p.total - p.exact)), label).toBe(r.surplus);
      r.people.forEach((p, i) => {
        const typed = bill.mode === "custom" && bill.people[i].fixed !== null;
        const diff = p.total - p.exact;
        if (!step || typed) expect(diff, label).toBe(0);
        else {
          expect(p.total % step, label).toBe(0);
          if (dir === "up") expect(diff >= 0 && diff < step, label).toBe(true);
          else expect(Math.abs(diff) <= step / 2, label).toBe(true);
        }
      });

      const shares = sum(r.people.map((p) => p.share));
      expect(shares, label).toBe(r.people.some((p) => p.exact > 0) ? 10_000 : 0);

      expect(r.payables.flatMap((g) => g.members).sort(), label).toEqual(
        bill.people.map((p) => p.id).sort(),
      );
      expect(sum(r.payables.map((g) => g.total)), label).toBe(sum(r.people.map((p) => p.total)));

      // After every transfer each payer is out of pocket for exactly their own line,
      // except the main payer, who also carries the rounding difference.
      const settlement = r.settlement!;
      expect(settlement.delta, label).toBe(0);
      if (r.unassigned === 0 && r.grandTotal > 0) {
        const off = r.payables.map((g) => {
          const paid = sum(bill.people.filter((p) => g.members.includes(p.id)).map((p) => p.paid));
          const sent = sum(settlement.transfers.filter((x) => x.from === g.id).map((x) => x.amount));
          const got = sum(settlement.transfers.filter((x) => x.to === g.id).map((x) => x.amount));
          return paid + sent - got - g.total;
        });
        expect(sum(off) + r.surplus, label).toBe(0);
        expect(off.filter((x) => x !== 0).length, label).toBeLessThanOrEqual(1);
        expect(settlement.transfers.length, label).toBeLessThan(r.payables.length);
      } else {
        expect(settlement.transfers, label).toEqual([]);
      }
    }
  });

  it("survive validation and share links unchanged", { timeout: 30_000 }, async () => {
    for (let seed = 1; seed <= 300; seed++) {
      const bill = withPayers(randomBill(seed), seed);
      expect(sanitizeBill(JSON.parse(JSON.stringify(bill))), `case ${seed}`).toEqual(bill);
      const shared = await decodeBill(await encodeBill(bill));
      expect(computeBill(shared!), `case ${seed}`).toEqual(computeBill(bill));
    }
  });
});
