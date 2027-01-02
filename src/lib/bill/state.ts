import { itemsSubtotal } from "@/lib/calculator/compute";
import { allocate, clampInt, CURRENCIES, FULL, MAX_AMOUNT, MAX_PRICE } from "@/lib/calculator/money";
import type { Bill, CurrencyCode, Item, Mode, Person } from "@/lib/calculator/types";
import { toggleSettled } from "@/lib/v2/settled";

export const MIN_PEOPLE = 2;
export const MAX_PEOPLE = 60;
export const MAX_ITEMS = 200;
export const MAX_FEES = 10;
export const MAX_NAME = 40;

export const createPerson = (id: string, name = ""): Person => ({
  id,
  name,
  excluded: false,
  percent: 0,
  locked: false,
  weight: 100,
  fixed: null,
  treatKind: "amount",
  treatValue: 0,
  treatJoins: false,
  skips: [],
  paidBy: null,
  paid: 0,
});

export const createItem = (id: string): Item => ({
  id,
  name: "",
  price: 0,
  qty: 1,
  category: "food",
  shares: {},
});

export function createBill(date = ""): Bill {
  return {
    version: 1,
    title: "",
    date,
    currency: "IDR",
    mode: "equal",
    treatSplit: "equal",
    amount: 0,
    people: [
      { ...createPerson("p1"), percent: FULL / 2 },
      { ...createPerson("p2"), percent: FULL / 2 },
    ],
    items: [],
    discount: { kind: "percent", value: 0, cap: 0 },
    service: 0,
    tax: 0,
    taxBase: "net",
    fees: [],
    rounding: { step: 0, dir: "up" },
    settle: false,
    payment: { method: "", number: "", holder: "" },
  };
}

/** True while nothing worth keeping has been typed. */
export const isPristine = (bill: Bill) =>
  JSON.stringify(bill) === JSON.stringify(createBill(bill.date));

/** Short sequential ids keep share links small and give unnamed people a stable number. */
export function nextId(prefix: string, list: readonly { id: string }[]): string {
  return prefix + (Math.max(0, ...list.map((x) => Number(x.id.slice(1)) || 0)) + 1);
}

/** Who the percentages are split between: everyone, or only the guests in "treat" mode. */
export function sharers(bill: Pick<Bill, "mode" | "people">): Person[] {
  if (bill.mode !== "treat") return bill.people;
  const guests = bill.people.filter((p) => p.treatValue === 0 || p.treatJoins);
  return guests.length ? guests : bill.people;
}

const sumPercent = (people: readonly Person[]) => people.reduce((sum, p) => sum + p.percent, 0);

/** Gives `free` whatever `group` still lacks to reach 100%, keeping their proportions. */
function fill(people: Person[], group: readonly Person[], free: readonly Person[]): Person[] {
  const freeIds = new Set(free.map((p) => p.id));
  const held = sumPercent(group.filter((p) => !freeIds.has(p.id)));
  const parts = allocate(Math.max(0, FULL - held), free.map((p) => p.percent));
  const next = new Map(free.map((p, i) => [p.id, parts[i]]));
  return people.map((p) => (next.has(p.id) ? { ...p, percent: next.get(p.id)! } : p));
}

/** Brings the unlocked percentages back to 100% in total. */
export function rebalance(bill: Bill): Bill {
  const group = sharers(bill);
  const unlocked = group.filter((p) => !p.locked);
  return { ...bill, people: fill(bill.people, group, unlocked.length ? unlocked : group) };
}

/**
 * Sets one percentage and lets the others absorb the difference: first the people who were not
 * edited recently, then anyone unlocked. If everybody else is locked the total is left off 100%
 * and the editor says so.
 */
export function setPercent(bill: Bill, id: string, value: number, recent: readonly string[]): Bill {
  const people = bill.people.map((p) =>
    p.id === id ? { ...p, percent: clampInt(value, 0, FULL) } : p,
  );
  const group = sharers({ ...bill, people });
  const movable = group.filter((p) => p.id !== id && !p.locked);
  const fresh = movable.filter((p) => !recent.includes(p.id));
  const heldWithoutFresh = sumPercent(group.filter((p) => !fresh.includes(p)));
  const free = fresh.length && heldWithoutFresh <= FULL ? fresh : movable;
  return { ...bill, people: free.length ? fill(people, group, free) : people };
}

export function toggleLock(bill: Bill, id: string): Bill {
  const people = bill.people.map((p) => (p.id === id ? { ...p, locked: !p.locked } : p));
  const next = { ...bill, people };
  const group = sharers(next);
  const unlocked = group.filter((p) => !p.locked);
  const locking = people.find((p) => p.id === id)?.locked;
  return locking && unlocked.length ? { ...next, people: fill(people, group, unlocked) } : next;
}

export function addPeople(bill: Bill, names: readonly string[]): Bill {
  const people = [...bill.people];
  const unlocked = people.filter((p) => !p.locked);
  const percent = unlocked.length ? Math.round(sumPercent(unlocked) / unlocked.length) : 0;
  for (const name of names) {
    if (people.length >= MAX_PEOPLE) break;
    people.push({ ...createPerson(nextId("p", people), name), percent });
  }
  return rebalance({ ...bill, people });
}

/** Pasted names go to people without a name first, the rest join as new people. */
export function applyNames(bill: Bill, names: readonly string[]): Bill {
  const queue = [...names];
  const people = bill.people.map((p) => (p.name ? p : { ...p, name: queue.shift() ?? "" }));
  return addPeople({ ...bill, people }, queue);
}

export function removePerson(bill: Bill, id: string): Bill {
  if (bill.people.length <= MIN_PEOPLE) return bill;
  return rebalance({
    // Their id may go to the next person who joins, and a stamp must not.
    ...(bill.settledByParticipantId?.[id] ? toggleSettled(bill, id) : bill),
    people: bill.people
      .filter((p) => p.id !== id)
      .map((p) => (p.paidBy === id ? { ...p, paidBy: null } : p)),
    items: bill.items.map((item) => {
      const shares = { ...item.shares };
      delete shares[id];
      return { ...item, shares };
    }),
  });
}

export function updatePerson(bill: Bill, id: string, patch: Partial<Person>): Bill {
  const next = { ...bill, people: bill.people.map((p) => (p.id === id ? { ...p, ...patch } : p)) };
  // Becoming a host changes who shares the leftover percentages.
  return "treatValue" in patch || "treatJoins" in patch ? rebalance(next) : next;
}

/** `payer` = null detaches. Whoever pays for others cannot be paid for at the same time. */
export function setPaidBy(bill: Bill, id: string, payer: string | null): Bill {
  return {
    ...bill,
    people: bill.people.map((p) => {
      if (p.id === id) return { ...p, paidBy: payer === id ? null : payer };
      if (p.id === payer) return { ...p, paidBy: null };
      return payer && p.paidBy === id ? { ...p, paidBy: payer } : p;
    }),
  };
}

export function setMode(bill: Bill, mode: Mode): Bill {
  const next = { ...bill, mode };
  if (mode === "items" && !bill.items.length) next.items = [createItem("i1")];
  // Leaving an itemized bill keeps its total, even if another one was typed before the dishes.
  if (bill.mode === "items" && mode !== "items") {
    next.amount = Math.min(MAX_AMOUNT, itemsSubtotal(bill.items)) || bill.amount;
  }
  return rebalance(next);
}

/** One person pays for the whole table, whatever the mode was. */
export function treatAll(bill: Bill, id: string): Bill {
  const next = setMode(bill, "treat");
  return rebalance({
    ...next,
    people: next.people.map((p) => ({
      ...p,
      treatKind: "percent",
      treatValue: p.id === id ? FULL : 0,
      treatJoins: false,
    })),
  });
}

/** Tapping a person on an item. Removing the last one hands the item back to the whole table. */
export function toggleShare(item: Item, personId: string): Item {
  const shares = { ...item.shares };
  if (shares[personId]) delete shares[personId];
  else shares[personId] = 1;
  return { ...item, shares };
}

/** Keeps the number people see (150 stays 150) while the minor unit changes underneath. */
export function setCurrency(bill: Bill, currency: CurrencyCode): Bill {
  const from = CURRENCIES[bill.currency];
  const to = CURRENCIES[currency];
  const factor = 10 ** (to.decimals - from.decimals);
  const convert = (amount: number, max = MAX_AMOUNT) => clampInt(amount * factor, 0, max);
  return {
    ...bill,
    currency,
    amount: convert(bill.amount),
    items: bill.items.map((item) => ({ ...item, price: convert(item.price, MAX_PRICE) })),
    fees: bill.fees.map((fee) => ({ ...fee, amount: convert(fee.amount, MAX_PRICE) })),
    discount: {
      ...bill.discount,
      value: bill.discount.kind === "amount" ? convert(bill.discount.value) : bill.discount.value,
      cap: convert(bill.discount.cap),
    },
    people: bill.people.map((p) => ({
      ...p,
      paid: convert(p.paid),
      fixed: p.fixed === null ? null : convert(p.fixed),
      treatValue: p.treatKind === "amount" ? convert(p.treatValue) : p.treatValue,
    })),
    rounding: { ...bill.rounding, step: to.steps[from.steps.indexOf(bill.rounding.step)] ?? 0 },
  };
}

/** Cuts by character, so an emoji at the limit is never split in half. */
export const clip = (text: string, max: number) => [...text].slice(0, max).join("");

/** "Andi, Budi" or one name per line, with or without list numbers and bullets. */
export function parseNames(text: string): string[] {
  return text
    .split(/[\n,;]+/)
    .map((name) =>
      clip(
        name
          .replace(/^\s*(?:\d+[.)]|[-*•])\s*/, "")
          .replace(/\s+/g, " ")
          .trim(),
        MAX_NAME,
      ),
    )
    .filter(Boolean)
    .slice(0, MAX_PEOPLE);
}
