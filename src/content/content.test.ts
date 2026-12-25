import { describe, expect, it } from "vitest";
import { createBill, createPerson, MAX_PEOPLE } from "@/lib/bill/state";
import { computeBill } from "@/lib/calculator/compute";
import { CURRENCIES, formatMoney } from "@/lib/calculator/money";
import type { Bill, CurrencyCode } from "@/lib/calculator/types";
import { getDict, LOCALES } from "@/lib/i18n";
import { COMMON, currencyLabel, matchesCurrency } from "./currencies";
import { faq } from "./faq";
import { home, WHY } from "./home";
import { preset, PRESET_IDS } from "./presets";
import { tutorial } from "./tutorial";

const rp = (amount: number) => formatMoney(amount, "IDR");
const table = (people: number, bill: Partial<Bill>): Bill => ({
  ...createBill(),
  people: Array.from({ length: people }, (_, i) => createPerson(`p${i + 1}`)),
  ...bill,
});

/** Every amount the engine produces for a bill, as the page prints it. */
function amounts(bill: Bill): Set<string> {
  const r = computeBill(bill);
  const numbers = [
    r.subtotal,
    r.discount,
    r.service,
    r.tax,
    r.fees,
    r.grandTotal,
    r.subtotal - r.discount + r.service,
    ...r.people.flatMap((p) => [p.total, p.covered, p.base]),
    ...bill.people.map((p) => p.paid),
    ...bill.items.map((item) => item.price),
    r.grandTotal - r.people.reduce((sum, p) => sum + p.covered, 0),
    r.grandTotal - bill.people.reduce((sum, p) => sum + (p.fixed ?? 0), 0),
    // What the promo would have been worth without its cap.
    Math.round((r.subtotal * bill.discount.value) / 10_000),
  ];
  return new Set(numbers.map(rp));
}

const codes = Object.keys(CURRENCIES) as CurrencyCode[];
const quoted = (text: string) => text.match(/Rp[\d.]*\d/g) ?? [];

describe.each(LOCALES)("%s copy", (locale) => {
  const guide = tutorial[locale];
  const answers = faq(locale, false).topics.flatMap((topic) => topic.questions);
  const answer = (id: string) => answers.find((question) => question.id === id)!.a;

  it("quotes only amounts the calculator really gives (guide)", () => {
    for (const { id, note } of guide.guides) {
      const known = amounts(preset(id, locale));
      for (const amount of quoted(note)) expect([...known], `${id}: ${note}`).toContain(amount);
    }
  });

  it("explains the missing rupiah on the home page correctly", () => {
    const r = computeBill(table(WHY.people, { amount: WHY.amount, service: WHY.service, tax: WHY.tax }));
    const naive = Math.round((WHY.amount * (10_000 + WHY.service + WHY.tax)) / 10_000);
    const [most, ...rest] = r.people.map((p) => p.total);
    expect(new Set(rest).size).toBe(1);
    const text = home[locale].why.text.join(" ");
    for (const amount of [WHY.amount, naive, r.grandTotal, r.grandTotal - naive, most, rest[0]]) {
      expect(text).toContain(rp(amount));
    }
    expect(quoted(text).length).toBeGreaterThan(5);
  });

  it("answers the tax order with the engine's numbers", () => {
    const r = computeBill(table(2, { amount: 200_000, service: 500, tax: 1_000 }));
    for (const amount of [200_000, 200_000 + r.service, r.tax, r.grandTotal, 230_000]) {
      expect(answer("urutan-pajak")).toContain(rp(amount));
    }
  });

  it("answers the other examples with the engine's numbers", () => {
    const weighted = computeBill(
      table(2, {
        mode: "weight",
        amount: 300_000,
        people: [{ ...createPerson("p1"), weight: 200 }, createPerson("p2")],
      }),
    );
    const thirds = computeBill(table(3, { amount: 100_000 }));
    const treat = computeBill(preset("treat", locale));
    const settle = computeBill(preset("settle", locale));
    const expected: Record<string, number[]> = {
      bobot: [300_000, ...weighted.people.map((p) => p.total)],
      "selisih-rupiah": [100_000, ...thirds.people.map((p) => p.total)],
      "traktir-sebagian": [treat.grandTotal, ...treat.people.map((p) => p.total)],
      talangan: [settle.grandTotal],
    };
    for (const [id, numbers] of Object.entries(expected)) {
      for (const amount of numbers) expect(answer(id), id).toContain(rp(amount));
    }
    expect(settle.settlement!.transfers).toHaveLength(3);
    expect(answer("batas")).toContain(String(MAX_PEOPLE));
    expect(answer("batas")).toContain(`${codes.length - 1} `);
  });

  it("names buttons and fields exactly as the interface does", () => {
    const labels = JSON.stringify(
      getDict(locale),
      (_, value) => (typeof value === "function" ? value("x", "x") : value),
    ).toLowerCase();
    const outside = ["30%", "tambahkan ke layar utama", "add to home screen"];
    const copy = JSON.stringify([guide, home[locale], answers]);
    const names = [...copy.matchAll(/“([^”]+)”/g)].map((m) => m[1].toLowerCase());
    expect(names.length).toBeGreaterThan(12);
    for (const name of names) {
      if (!outside.some((text) => name.includes(text))) expect(labels, name).toContain(name);
    }
  });

  it("covers every example, has unique ids and no dashes used as pauses", () => {
    expect(guide.guides.map((g) => g.id)).toEqual([...PRESET_IDS]);
    expect(new Set(answers.map((a) => a.id)).size).toBe(answers.length);
    expect(JSON.stringify([guide, home[locale], answers, getDict(locale)])).not.toMatch(/[–—]/);
  });
});

describe("currency list", () => {
  it.each([
    ["jerman", ["EUR"]],
    ["Germany", ["EUR"]],
    ["pantai gading", ["XOF"]],
    ["sao tome", ["STN"]],
    ["Cordoba", ["NIO"]],
    ["dollar singapore", ["SGD"]],
    ["hongkong", ["HKD"]],
    ["korea", ["KPW", "KRW"]],
    ["chf", ["CHF"]],
    ["฿", ["THB"]],
    ["bitcoin", []],
  ])("finds %j", (query, expected) => {
    expect(codes.filter((code) => matchesCurrency(code, query))).toEqual(expected);
  });

  it("names each currency once per language and finds it by that name", () => {
    for (const locale of LOCALES) {
      const labels = codes.map((code) => currencyLabel(code, getDict(locale)));
      expect(new Set(labels).size).toBe(codes.length);
      codes.forEach((code, i) => expect(matchesCurrency(code, labels[i]), labels[i]).toBe(true));
    }
    expect(currencyLabel("IDR", getDict("id"))).toBe("Rupiah (Rp)");
    expect(currencyLabel("CHF", getDict("en"))).toBe("Swiss franc (CHF)");
    expect(new Set(COMMON).size).toBe(COMMON.length);
  });
});

it("has the same questions in both languages", () => {
  const ids = LOCALES.map((l) => faq(l, true).topics.map((t) => [t.id, t.questions.map((q) => [q.id, q.guide])]));
  expect(ids[0]).toEqual(ids[1]);
});
