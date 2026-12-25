import { describe, expect, it } from "vitest";
import { minTransfers } from "./settle";

const balances = (...nets: number[]) => nets.map((net, i) => ({ id: `p${i + 1}`, net }));

function settles(nets: number[]) {
  const left = new Map(balances(...nets).map((b) => [b.id, b.net]));
  const transfers = minTransfers(balances(...nets));
  for (const { from, to, amount } of transfers) {
    expect(amount).toBeGreaterThan(0);
    left.set(from, left.get(from)! + amount);
    left.set(to, left.get(to)! - amount);
  }
  expect([...left.values()].every((net) => net === 0)).toBe(true);
  return transfers.length;
}

/** Independent reference: try every way to pass the first open balance on to someone else. */
function fewest(nets: number[]): number {
  const open = nets.filter((net) => net !== 0);
  if (!open.length) return 0;
  const [first, ...rest] = open;
  let best = Number.POSITIVE_INFINITY;
  rest.forEach((net, i) => {
    if (net * first < 0) {
      best = Math.min(best, 1 + fewest(rest.map((x, j) => (i === j ? x + first : x))));
    }
  });
  return best;
}

describe("minTransfers", () => {
  it("does nothing when everyone is even", () => {
    expect(minTransfers(balances(0, 0, 0))).toEqual([]);
    expect(minTransfers([])).toEqual([]);
  });

  it("pairs people up when that saves a transfer", () => {
    // Always matching the largest debt to the largest credit would take 4 transfers.
    expect(settles([60, 50, 40, -90, -60])).toBe(3);
  });

  it("matches the example in the spec", () => {
    expect(minTransfers(balances(45_000, 20_000, -45_000, -20_000))).toEqual(
      expect.arrayContaining([
        { from: "p3", to: "p1", amount: 45_000 },
        { from: "p4", to: "p2", amount: 20_000 },
      ]),
    );
  });

  it("is as short as an exhaustive search on random tables", () => {
    let seed = 7;
    const next = (max: number) => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed % max;
    };
    for (let round = 0; round < 400; round++) {
      const nets = Array.from({ length: 2 + next(5) }, () => next(13) - 6);
      nets.push(-nets.reduce((a, b) => a + b, 0));
      expect(settles(nets)).toBe(fewest(nets));
    }
  });

  it("still settles big groups, in fewer transfers than people", () => {
    const nets = Array.from({ length: 59 }, (_, i) => (i % 2 ? 1_000 + i * 37 : -900 - i * 53));
    nets.push(-nets.reduce((a, b) => a + b, 0));
    expect(settles(nets)).toBeLessThan(60);
  });
});
