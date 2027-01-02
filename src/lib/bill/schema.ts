import { clampInt, CURRENCIES, FULL, MAX_AMOUNT, MAX_PRICE, MAX_QTY } from "@/lib/calculator/money";
import { TAX_BASES, type Bill, type Category, type Person } from "@/lib/calculator/types";
import { readSettled } from "@/lib/v2/settled";
import {
  clip,
  createBill,
  createItem,
  createPerson,
  MAX_FEES,
  MAX_ITEMS,
  MAX_NAME,
  MAX_PEOPLE,
  MIN_PEOPLE,
  nextId,
  rebalance,
} from "./state";

type Raw = Record<string, unknown>;

const CATEGORIES: readonly Category[] = ["food", "drink", "alcohol"];
export const MAX_WEIGHT = 9_900;
export const MAX_PORTION = 99;

const isRaw = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown, max: number) => (Array.isArray(v) ? v.filter(isRaw).slice(0, max) : []);
const money = (v: unknown, max = MAX_AMOUNT) => clampInt(v, 0, max);
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback;

/** One line, no control characters or broken emoji halves, bounded. */
const text = (v: unknown, max: number) =>
  typeof v === "string"
    ? clip(v.replace(/[\p{Cc}\p{Cs}\u2028\u2029\u202a-\u202e\u2066-\u2069]+/gu, " "), max)
    : "";

/** Drops entries whose id is malformed or repeated. */
function withIds(entries: Raw[], prefix: string): (Raw & { id: string })[] {
  const seen = new Set<string>();
  return entries.filter((entry): entry is Raw & { id: string } => {
    const { id } = entry;
    if (typeof id !== "string" || !new RegExp(`^${prefix}\\d{1,6}$`).test(id) || seen.has(id)) {
      return false;
    }
    seen.add(id);
    return true;
  });
}

/**
 * Turns anything (localStorage, a share link, a Redis value) into a valid bill, or null when it is
 * not one. Missing fields get their defaults, so share links only carry what differs from them.
 */
export function sanitizeBill(input: unknown): Bill | null {
  if (!isRaw(input) || input.version !== 1) return null;
  const rawPeople = withIds(list(input.people, MAX_PEOPLE), "p");
  if (!rawPeople.length) return null;

  const base = createBill();
  const ids = new Set(rawPeople.map((p) => p.id));
  const people: Person[] = rawPeople.map((p) => {
    const treatKind = oneOf(p.treatKind, ["amount", "percent"], "amount");
    return {
      ...createPerson(p.id, text(p.name, MAX_NAME)),
      excluded: p.excluded === true,
      percent: clampInt(p.percent, 0, FULL),
      locked: p.locked === true,
      weight: p.weight === undefined ? 100 : clampInt(p.weight, 0, MAX_WEIGHT),
      fixed: typeof p.fixed === "number" ? money(p.fixed) : null,
      treatKind,
      treatValue: money(p.treatValue, treatKind === "percent" ? FULL : MAX_AMOUNT),
      treatJoins: p.treatJoins === true,
      skips: Array.isArray(p.skips) ? CATEGORIES.filter((c) => (p.skips as unknown[]).includes(c)) : [],
      paidBy: typeof p.paidBy === "string" && p.paidBy !== p.id && ids.has(p.paidBy) ? p.paidBy : null,
      paid: money(p.paid),
    };
  });
  while (people.length < MIN_PEOPLE) people.push(createPerson(nextId("p", people)));

  const currency = oneOf(
    input.currency,
    Object.keys(CURRENCIES) as (keyof typeof CURRENCIES)[],
    base.currency,
  );
  const discount = isRaw(input.discount) ? input.discount : {};
  const discountKind = oneOf(discount.kind, ["amount", "percent"], base.discount.kind);
  const rounding = isRaw(input.rounding) ? input.rounding : {};
  const payment = isRaw(input.payment) ? input.payment : {};

  const bill: Bill = {
    version: 1,
    title: text(input.title, 60),
    date: typeof input.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : "",
    currency,
    mode: oneOf(input.mode, ["equal", "items", "percent", "weight", "treat", "custom"], base.mode),
    treatSplit: oneOf(input.treatSplit, ["equal", "percent", "weight"], base.treatSplit),
    amount: money(input.amount),
    people,
    items: withIds(list(input.items, MAX_ITEMS), "i").map((item) => ({
      ...createItem(item.id),
      name: text(item.name, 60),
      price: money(item.price, MAX_PRICE),
      qty: item.qty === undefined ? 1 : clampInt(item.qty, 1, MAX_QTY),
      category: oneOf(item.category, CATEGORIES, "food"),
      shares: Object.fromEntries(
        Object.entries(isRaw(item.shares) ? item.shares : {})
          .filter(([id]) => ids.has(id))
          .map(([id, portion]) => [id, clampInt(portion, 0, MAX_PORTION)] as const)
          .filter(([, portion]) => portion > 0),
      ),
    })),
    discount: {
      kind: discountKind,
      value: money(discount.value, discountKind === "percent" ? FULL : MAX_AMOUNT),
      cap: money(discount.cap),
    },
    service: clampInt(input.service, 0, FULL),
    tax: clampInt(input.tax, 0, FULL),
    taxBase: oneOf(input.taxBase, TAX_BASES, base.taxBase),
    fees: withIds(list(input.fees, MAX_FEES), "f").map((fee) => ({
      id: fee.id,
      name: text(fee.name, 40),
      amount: money(fee.amount, MAX_PRICE),
      split: oneOf(fee.split, ["equal", "proportional"], "equal"),
    })),
    rounding: {
      step: CURRENCIES[currency].steps.includes(rounding.step as number) ? (rounding.step as number) : 0,
      dir: oneOf(rounding.dir, ["up", "nearest"], "up"),
    },
    settle: input.settle === true,
    payment: {
      method: text(payment.method, 40),
      number: text(payment.number, 40),
      holder: text(payment.holder, 40),
    },
    ...readSettled(input.settledByParticipantId, ids),
  };
  // Share links leave out percentages that do not count, so those start from an even split again.
  return people.some((p) => p.percent) ? bill : rebalance(bill);
}
