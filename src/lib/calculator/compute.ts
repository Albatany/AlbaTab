import { allocate, FULL, mulDiv } from "./money";
import { minTransfers } from "./settle";
import type { Bill, BillResult, Item, ItemResult, Payable, Person, PersonResult } from "./types";

const total = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/** Weights as given, or `fallback` when none is positive (everyone excluded, all zero...). */
const usable = (weights: number[], fallback: number[]) =>
  weights.some((w) => w > 0) ? weights : fallback;

/** Who shares an item, as portions aligned with `people`. */
export function itemWeights(item: Item, people: readonly Person[]): number[] {
  const everyone = people.map(() => 1);
  return usable(
    people.map((p) => item.shares[p.id] ?? 0),
    usable(
      people.map((p) => (p.skips.includes(item.category) ? 0 : 1)),
      everyone,
    ),
  );
}

export const itemsSubtotal = (items: readonly Item[]) =>
  total(items.map((item) => item.price * item.qty));

/** Bill-level amounts, each a whole minor unit, exactly as a receipt prints them. */
function charges(bill: Bill) {
  const subtotal = bill.mode === "items" ? itemsSubtotal(bill.items) : bill.amount;

  const { kind, value, cap } = bill.discount;
  let discount = kind === "amount" ? value : mulDiv(subtotal, value, FULL);
  if (kind === "percent" && cap > 0) discount = Math.min(discount, cap);
  discount = Math.min(discount, subtotal);

  const net = subtotal - discount;
  const service = mulDiv(bill.taxBase === "net" ? net : subtotal, bill.service, FULL);
  const taxable = {
    net: net + service,
    listed: net + service,
    gross: subtotal + service,
    subtotal,
  }[bill.taxBase];
  const tax = mulDiv(taxable, bill.tax, FULL);
  const fees = total(bill.fees.map((fee) => fee.amount));

  return { subtotal, discount, service, tax, fees, grandTotal: net + service + tax + fees };
}

const blank = (id: string): PersonResult => ({
  id,
  base: 0,
  discount: 0,
  service: 0,
  tax: 0,
  fees: 0,
  covered: 0,
  exact: 0,
  total: 0,
  share: 0,
});

/** Portions for the plain modes, also used for the leftover in "treat" mode. */
function modeWeights(mode: Bill["mode"] | Bill["treatSplit"], people: readonly Person[]) {
  if (mode === "percent") return people.map((p) => p.percent);
  if (mode === "weight") return people.map((p) => p.weight);
  return people.map(() => 1);
}

function roundTo(amount: number, { step, dir }: Bill["rounding"]): number {
  if (step <= 0) return amount;
  const units = dir === "up" ? Math.ceil(amount / step) : Math.round(amount / step);
  return units * step;
}

/** Follows "paid by" links to whoever finally pays. Broken or circular links are ignored. */
export function payerOf(id: string, people: readonly Person[]): string {
  const seen = new Set<string>();
  let current = id;
  for (;;) {
    seen.add(current);
    const next = people.find((p) => p.id === current)?.paidBy;
    if (!next || !people.some((p) => p.id === next)) return current;
    if (seen.has(next)) return id;
    current = next;
  }
}

/**
 * The whole bill in one pure pass.
 *
 * Invariant: sum(people.exact) + unassigned === grandTotal, and `unassigned` is only ever
 * non-zero in "custom" mode when the typed amounts do not match the bill.
 */
export function computeBill(bill: Bill): BillResult {
  const { people, mode } = bill;
  const money = charges(bill);
  const results = people.map((p) => blank(p.id));
  const everyone = people.map(() => 1);
  let items: ItemResult[] = [];
  let unassigned = people.length ? 0 : money.grandTotal;

  if (mode === "treat") {
    let left = money.grandTotal;
    people.forEach((p, i) => {
      const wanted =
        p.treatKind === "percent" ? mulDiv(money.grandTotal, p.treatValue, FULL) : p.treatValue;
      results[i].covered = Math.min(wanted, left);
      left -= results[i].covered;
    });
    const guests = usable(
      people.map((p) => (p.treatValue === 0 || p.treatJoins ? 1 : 0)),
      everyone,
    );
    const weights = modeWeights(bill.treatSplit, people).map((w, i) => w * guests[i]);
    allocate(left, usable(weights, guests)).forEach((part, i) => {
      results[i].exact = results[i].covered + part;
    });
  } else if (mode === "custom") {
    const open = people.map((p) => (p.fixed === null ? 1 : 0));
    const left = money.grandTotal - total(people.map((p) => p.fixed ?? 0));
    const share = left > 0 && open.includes(1) ? allocate(left, open) : everyone.map(() => 0);
    people.forEach((p, i) => {
      results[i].exact = p.fixed ?? share[i];
    });
    unassigned = left - total(share);
  } else {
    let base: number[];
    let weights: number[];
    /** What rounding still keeps from each person, see `allocate`. */
    let owed = everyone.map(() => 0);
    if (mode === "items") {
      items = bill.items.map((item) => {
        const line = item.price * item.qty;
        return { id: item.id, total: line, shares: allocate(line, itemWeights(item, people), owed) };
      });
      base = people.map((_, i) => total(items.map((item) => item.shares[i])));
      weights = everyone;
    } else {
      weights = usable(
        mode === "equal" ? people.map((p) => (p.excluded ? 0 : 1)) : modeWeights(mode, people),
        everyone,
      );
      base = allocate(money.subtotal, weights, owed);
    }

    // Money back: whoever rounding has charged the most so far is first in line. Following the
    // rounded base keeps a discount from ever exceeding what someone pays.
    const kept = 1 - money.discount / (money.subtotal || 1);
    const credit = owed.map((x) => -x * kept);
    const discount = allocate(money.discount, usable(base, weights), credit);
    owed = credit.map((x) => -x);

    // Service and tax follow what each person ordered, or the split itself in the other modes.
    const proportional = mode === "items" ? usable(base, weights) : weights;
    const sharers = proportional.map((w) => (w > 0 ? 1 : 0));
    const service = allocate(money.service, proportional, owed);
    const tax = allocate(money.tax, proportional, owed);
    const fees = bill.fees.map((fee) =>
      allocate(fee.amount, fee.split === "equal" ? sharers : proportional, owed),
    );
    results.forEach((r, i) => {
      r.base = base[i];
      r.discount = discount[i];
      r.service = service[i];
      r.tax = tax[i];
      r.fees = total(fees.map((fee) => fee[i]));
      r.exact = r.base - r.discount + r.service + r.tax + r.fees;
    });
  }

  const shares = allocate(FULL, results.map((r) => r.exact));
  results.forEach((r, i) => {
    // An exact amount someone typed in stays exactly that.
    const keep = mode === "custom" && people[i].fixed !== null;
    r.total = keep ? r.exact : roundTo(r.exact, bill.rounding);
    r.share = r.exact > 0 ? shares[i] : 0;
  });
  const surplus = total(results.map((r) => r.total - r.exact));

  const payables: Payable[] = [];
  people.forEach((p, i) => {
    const id = payerOf(p.id, people);
    const group = payables.find((g) => g.id === id);
    if (group) {
      group.members.push(p.id);
      group.total += results[i].total;
    } else {
      payables.push({ id, members: [p.id], total: results[i].total });
    }
  });

  return {
    ...money,
    people: results,
    items,
    payables,
    surplus,
    unassigned,
    settlement: bill.settle ? settle(bill, payables, money.grandTotal, surplus, unassigned) : null,
  };
}

function settle(
  { people }: Bill,
  payables: Payable[],
  grandTotal: number,
  surplus: number,
  unassigned: number,
): NonNullable<BillResult["settlement"]> {
  const paid = total(people.map((p) => p.paid));
  const delta = grandTotal - paid;
  if (delta !== 0 || unassigned !== 0 || grandTotal === 0) return { paid, delta, transfers: [] };

  const paidByGroup = payables.map((g) =>
    total(people.filter((p) => g.members.includes(p.id)).map((p) => p.paid)),
  );
  // Whoever paid the most carries the rounding difference, so the balances still sum to zero.
  const main = paidByGroup.indexOf(Math.max(...paidByGroup));
  const balances = payables.map((g, i) => ({
    id: g.id,
    net: paidByGroup[i] - g.total + (i === main ? surplus : 0),
  }));
  return { paid, delta, transfers: minTransfers(balances) };
}
