import type { CurrencyCode } from "./currencies";

export type { CurrencyCode };

export type Mode = "equal" | "items" | "percent" | "weight" | "treat" | "custom";

/** How the balance is split once the hosts in "treat" mode have covered their part. */
export type TreatSplit = "equal" | "percent" | "weight";

export type Category = "food" | "drink" | "alcohol";

/**
 * What the tax is charged on.
 * - `net`: subtotal - discount + service (the usual Indonesian restaurant receipt)
 * - `listed`: the same, but service was charged on the price before the discount
 * - `gross`: subtotal + service, the discount comes off last
 * - `subtotal`: menu subtotal only, the discount comes off last
 */
export type TaxBase = "net" | "listed" | "gross" | "subtotal";
export const TAX_BASES: readonly TaxBase[] = ["net", "listed", "gross", "subtotal"];

/*
 * Units used everywhere below. All of them are integers.
 * - money: minor units of the bill currency (IDR 1 = Rp1, USD 1 = 1 cent, KWD 1 = 1 fils)
 * - percentages: basis points (10000 = 100%)
 * - weights: hundredths (100 = 1x)
 */

export interface Person {
  id: string;
  /** Empty means "not renamed yet": the UI shows a localized default. */
  name: string;
  /** Sits out in "equal" mode. */
  excluded: boolean;
  percent: number;
  locked: boolean;
  weight: number;
  /** "custom" mode: exact amount, or null to share the leftover. */
  fixed: number | null;
  /** "treat" mode: what this person covers first. 0 = not a host. */
  treatKind: "amount" | "percent";
  treatValue: number;
  /** "treat" mode: a host who also shares the remaining balance. */
  treatJoins: boolean;
  /** Categories this person opted out of when an item is shared by everyone. */
  skips: Category[];
  /** Someone else who pays this person's share (partner, family). */
  paidBy: string | null;
  /** Multi-payer layer: what this person already paid at the cashier. */
  paid: number;
}

export interface Item {
  id: string;
  name: string;
  price: number;
  qty: number;
  category: Category;
  /** personId -> portion. An empty object means the whole table shares it. */
  shares: Record<string, number>;
}

export interface Fee {
  id: string;
  name: string;
  amount: number;
  split: "equal" | "proportional";
}

export interface Bill {
  version: 1;
  title: string;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  currency: CurrencyCode;
  mode: Mode;
  treatSplit: TreatSplit;
  /** Bill amount for every mode except "items". */
  amount: number;
  people: Person[];
  items: Item[];
  discount: { kind: "amount" | "percent"; value: number; cap: number };
  service: number;
  tax: number;
  taxBase: TaxBase;
  fees: Fee[];
  rounding: { step: number; dir: "up" | "nearest" };
  /** Multi-payer settlement layer on or off. */
  settle: boolean;
  payment: { method: string; number: string; holder: string };
  /** Who has settled up. Missing while nobody has, as in every bill saved by the first version. */
  settledByParticipantId?: Record<string, true>;
  /** A picture of the payer's QRIS. It stays on this device, see `compact` in codec.ts. */
  qrisDataUrl?: string;
}

export interface PersonResult {
  id: string;
  /** Share of the menu subtotal. Zero in "treat" and "custom", which split the final total. */
  base: number;
  discount: number;
  service: number;
  tax: number;
  fees: number;
  /** "treat" mode: what a host covered before the rest was split. */
  covered: number;
  /** Before rounding. */
  exact: number;
  /** What this person owes, rounding included. */
  total: number;
  /** Effective share of the bill in basis points. */
  share: number;
}

export interface ItemResult {
  id: string;
  total: number;
  /** Aligned with `BillResult.people`. */
  shares: number[];
}

export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

export interface Payable {
  /** The person who pays for the whole group. */
  id: string;
  members: string[];
  total: number;
}

export interface BillResult {
  subtotal: number;
  discount: number;
  service: number;
  tax: number;
  fees: number;
  grandTotal: number;
  people: PersonResult[];
  items: ItemResult[];
  /** One line per payer after "paid by" groups are merged. */
  payables: Payable[];
  /** Collected minus owed because of rounding. Can be negative when rounding to nearest. */
  surplus: number;
  /** "custom" mode only: positive = still short, negative = over the bill. */
  unassigned: number;
  settlement: {
    paid: number;
    /** grandTotal - paid. Transfers are only produced when this is 0. */
    delta: number;
    transfers: Transfer[];
  } | null;
}
