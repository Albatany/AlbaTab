import type { Transfer } from "./types";

/** Above this many open balances the exact search gets expensive, so a greedy match takes over. */
const EXACT_LIMIT = 12;

interface Balance {
  id: string;
  /** Positive = should receive, negative = should pay. */
  net: number;
}

/** Largest debtor pays largest creditor until the group is settled: at most size - 1 transfers. */
function greedy(group: Balance[]): Transfer[] {
  const creditors = group.filter((b) => b.net > 0).map((b) => ({ ...b }));
  const debtors = group.filter((b) => b.net < 0).map((b) => ({ id: b.id, net: -b.net }));
  const bySize = (a: Balance, b: Balance) => b.net - a.net;
  const transfers: Transfer[] = [];
  while (creditors.length && debtors.length) {
    creditors.sort(bySize);
    debtors.sort(bySize);
    const amount = Math.min(creditors[0].net, debtors[0].net);
    transfers.push({ from: debtors[0].id, to: creditors[0].id, amount });
    creditors[0].net -= amount;
    debtors[0].net -= amount;
    if (creditors[0].net === 0) creditors.shift();
    if (debtors[0].net === 0) debtors.shift();
  }
  return transfers;
}

/**
 * Fewest possible transfers that settle every balance. Balances must add up to 0.
 *
 * A set of k balances that sums to zero on its own needs k - 1 transfers, so the minimum is
 * reached by cutting the table into as many zero-sum groups as possible (subset DP).
 */
export function minTransfers(balances: Balance[]): Transfer[] {
  const open = balances.filter((b) => b.net !== 0);
  const n = open.length;
  if (n === 0) return [];
  if (n > EXACT_LIMIT) return greedy(open);

  const size = 1 << n;
  const sum = new Array<number>(size).fill(0);
  const groups = new Array<number>(size).fill(0);
  for (let mask = 1; mask < size; mask++) {
    const low = 31 - Math.clz32(mask & -mask);
    sum[mask] = sum[mask & (mask - 1)] + open[low].net;
    let best = 0;
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) best = Math.max(best, groups[mask ^ (1 << i)]);
    }
    groups[mask] = best + (sum[mask] === 0 ? 1 : 0);
  }

  const transfers: Transfer[] = [];
  let current: Balance[] = [];
  let mask = size - 1;
  while (mask) {
    if (sum[mask] === 0 && current.length) {
      transfers.push(...greedy(current));
      current = [];
    }
    const target = groups[mask] - (sum[mask] === 0 ? 1 : 0);
    let pick = 0;
    while (!(mask & (1 << pick)) || groups[mask ^ (1 << pick)] !== target) pick++;
    current.push(open[pick]);
    mask ^= 1 << pick;
  }
  transfers.push(...greedy(current));
  return transfers;
}
