import { sanitizeBill } from "@/lib/bill/schema";
import type { Bill } from "@/lib/calculator/types";
import type { Locale } from "@/lib/i18n";

export const PRESET_IDS = [
  "equal",
  "items",
  "percent",
  "weight",
  "treat",
  "custom",
  "settle",
  "discount",
] as const;
export type PresetId = (typeof PRESET_IDS)[number];
/** The four steps of the guide share a small bill of their own. */
export type ExampleId = PresetId | "basics";

/**
 * The scenarios of the guide. They only list what differs from an empty bill and go through the
 * same validation as a shared link.
 */
const raw = (w: (id: string, en: string) => string): Record<ExampleId, object> => ({
  basics: {
    title: w("Makan Siang Bertiga", "Lunch for Three"),
    amount: 300_000,
    service: 500,
    tax: 1_000,
    people: [
      { id: "p1", name: "Andi" },
      { id: "p2", name: "Budi" },
      { id: "p3", name: "Citra" },
    ],
  },
  equal: {
    title: w("Ngopi Sore", "Afternoon Coffee"),
    amount: 100_000,
    people: [
      { id: "p1", name: "Andi" },
      { id: "p2", name: "Budi" },
      { id: "p3", name: "Citra" },
      { id: "p4", name: "Dewi", excluded: true },
    ],
  },
  items: {
    title: w("Kafe Akhir Pekan", "Weekend Café"),
    mode: "items",
    people: [
      { id: "p1", name: "Raka" },
      { id: "p2", name: "Sari" },
      { id: "p3", name: "Bima" },
      { id: "p4", name: "Tika" },
    ],
    items: [
      { id: "i1", name: "Nasi goreng", price: 45_000, shares: { p1: 1 } },
      { id: "i2", name: w("Sop buntut", "Oxtail soup"), price: 85_000, shares: { p3: 1 } },
      { id: "i3", name: "Pizza margherita", price: 96_000, shares: { p2: 1, p4: 1 } },
      { id: "i4", name: w("Es teh manis", "Iced tea"), price: 12_000, qty: 4, category: "drink" },
    ],
    service: 500,
    tax: 1_000,
  },
  percent: {
    title: w("Makan Siang Tim", "Team Lunch"),
    mode: "percent",
    amount: 850_000,
    people: [
      { id: "p1", name: "Pak Arif", percent: 4_000, locked: true },
      { id: "p2", name: "Nadia", percent: 2_000 },
      { id: "p3", name: "Yoga", percent: 2_000 },
      { id: "p4", name: "Lia", percent: 2_000 },
    ],
  },
  weight: {
    title: w("Makan Bareng Senior", "Dinner with the Seniors"),
    mode: "weight",
    amount: 500_000,
    people: [
      { id: "p1", name: "Kak Dimas", weight: 200 },
      { id: "p2", name: "Rani" },
      { id: "p3", name: "Fajar" },
      { id: "p4", name: "Hana" },
    ],
  },
  treat: {
    title: w("Ulang Tahun Sinta", "Sinta's Birthday"),
    mode: "treat",
    amount: 780_000,
    people: [
      { id: "p1", name: "Sinta", treatValue: 300_000 },
      { id: "p2", name: "Aldo" },
      { id: "p3", name: "Maya" },
      { id: "p4", name: "Reza" },
      { id: "p5", name: "Putri" },
    ],
  },
  custom: {
    title: w("Makan Malam Berempat", "Dinner for Four"),
    mode: "custom",
    amount: 415_000,
    people: [
      { id: "p1", name: "Gilang", fixed: 75_000 },
      { id: "p2", name: "Ayu", fixed: 60_000 },
      { id: "p3", name: "Doni" },
      { id: "p4", name: "Wulan" },
    ],
  },
  settle: {
    title: w("Nongkrong Malam Minggu", "Saturday Night Out"),
    amount: 480_000,
    settle: true,
    people: [
      { id: "p1", name: "Andi", paid: 300_000 },
      { id: "p2", name: "Budi", paid: 180_000 },
      { id: "p3", name: "Citra" },
      { id: "p4", name: "Dewi" },
    ],
  },
  discount: {
    title: w("Pesan Antar Kantor", "Office Delivery"),
    amount: 240_000,
    people: [
      { id: "p1", name: "Vina" },
      { id: "p2", name: "Tomi" },
      { id: "p3", name: "Eka" },
    ],
    discount: { kind: "percent", value: 3_000, cap: 50_000 },
    fees: [{ id: "f1", name: w("Ongkir", "Delivery"), amount: 15_000, split: "equal" }],
  },
});

export function preset(id: ExampleId, locale: Locale): Bill {
  const words = (indonesian: string, english: string) => (locale === "id" ? indonesian : english);
  return sanitizeBill({ version: 1, ...raw(words)[id] })!;
}
