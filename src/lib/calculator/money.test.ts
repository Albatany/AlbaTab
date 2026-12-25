import { describe, expect, it } from "vitest";
import {
  allocate,
  clampInt,
  CURRENCIES,
  formatHundredths,
  formatMoney,
  MAX_AMOUNT,
  mulDiv,
  parseHundredths,
  parseMoney,
} from "./money";
import type { CurrencyCode } from "./types";

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe("allocate (Largest Remainder)", () => {
  it("never loses or invents a rupiah", () => {
    expect(allocate(100_000, [1, 1, 1])).toEqual([33_334, 33_333, 33_333]);
    expect(allocate(10, [1, 1, 1, 1, 1, 1])).toEqual([2, 2, 2, 2, 1, 1]);
    expect(allocate(1, [1, 1, 1])).toEqual([1, 0, 0]);
  });

  it("gives the leftover to the largest remainders", () => {
    // 100 x 1/6, 2/6, 3/6 = 16.67, 33.33, 50
    expect(allocate(100, [1, 2, 3])).toEqual([17, 33, 50]);
  });

  it("remembers who already paid the odd rupiah", () => {
    const owed = [0, 0, 0];
    const rounds = Array.from({ length: 3 }, () => allocate(100, [1, 1, 1], owed));
    expect(rounds).toEqual([
      [34, 33, 33],
      [33, 34, 33],
      [33, 33, 34],
    ]);
    owed.forEach((x) => expect(x).toBeCloseTo(0));
  });

  it("never charges someone whose weight is zero", () => {
    for (let total = 0; total < 50; total++) {
      expect(allocate(total, [3, 0, 7, 0, 1], [0, 9, 0, 9, 0])[1]).toBe(0);
      expect(allocate(total, [3, 0, 7, 0, 1], [0, 9, 0, 9, 0])[3]).toBe(0);
    }
  });

  it("falls back to equal parts when no weight is usable", () => {
    expect(allocate(90, [0, 0, 0])).toEqual([30, 30, 30]);
    expect(allocate(90, [Number.NaN, -5, Number.POSITIVE_INFINITY])).toEqual([30, 30, 30]);
  });

  it("copes with nobody, nothing and nonsense", () => {
    expect(allocate(100, [])).toEqual([]);
    expect(allocate(0, [1, 2])).toEqual([0, 0]);
    expect(allocate(-10, [1, 2])).toEqual([0, 0]);
    expect(allocate(Number.NaN, [1, 2])).toEqual([0, 0]);
  });

  it("stays exact far beyond billions", () => {
    const parts = allocate(8_999_999_999_999_999, [1, 1, 1, 3, 7]);
    expect(sum(parts)).toBe(8_999_999_999_999_999);
    expect(parts.every(Number.isSafeInteger)).toBe(true);
  });
});

describe("mulDiv", () => {
  it("rounds half up", () => {
    expect(mulDiv(5, 1000, 10_000)).toBe(1); // 0.5
    expect(mulDiv(4, 1000, 10_000)).toBe(0); // 0.4
    expect(mulDiv(225_750, 1000, 10_000)).toBe(22_575);
  });

  it("does not drift where floating point would", () => {
    // 1.005 * 100 is 100.49999999999999 as a float.
    expect(mulDiv(1_005, 1_000, 10_000)).toBe(101);
    expect(mulDiv(999_999_999_999_999, 9_999, 10_000)).toBe(999_899_999_999_999);
  });
});

describe("clampInt", () => {
  it("sanitizes everything that is not a number in range", () => {
    expect(clampInt(Number.NaN, 0, 10)).toBe(0);
    expect(clampInt(Number.POSITIVE_INFINITY, 0, 10)).toBe(0);
    expect(clampInt("7", 0, 10)).toBe(0);
    expect(clampInt(-3, 0, 10)).toBe(0);
    expect(clampInt(99, 0, 10)).toBe(10);
    expect(clampInt(2.5, 0, 10)).toBe(3);
  });
});

describe("formatting", () => {
  it("prints each currency the way people read it", () => {
    expect(formatMoney(150_000, "IDR")).toBe("Rp150.000");
    expect(formatMoney(0, "IDR")).toBe("Rp0");
    expect(formatMoney(1_250_000_000, "IDR")).toBe("Rp1.250.000.000");
    expect(formatMoney(123_456, "USD")).toBe("$1,234.56");
    expect(formatMoney(5, "EUR")).toBe("€0.05");
    expect(formatMoney(12_000, "JPY")).toBe("¥12,000");
    expect(formatMoney(100, "SGD")).toBe("S$1.00");
    expect(formatMoney(100, "MYR")).toBe("RM1.00");
    expect(formatMoney(-50_000, "IDR")).toBe("−Rp50.000");
    expect(formatMoney(1_250, "CHF")).toBe("CHF\u00a012.50");
    expect(formatMoney(4_750, "KWD")).toBe("KWD\u00a04.750");
    expect(formatMoney(45_000, "KRW")).toBe("₩45,000");
  });
});

describe("parseMoney", () => {
  it.each([
    ["150.000", 150_000],
    ["150000", 150_000],
    ["Rp 150.000,00", 150_000],
    ["150,000", 150_000],
    ["1.250.000", 1_250_000],
    ["12,5", 12],
    ["", 0],
    ["abc", 0],
    ["-5000", 5_000],
    ["99999999999999999999", MAX_AMOUNT],
  ])("reads %j as rupiah", (text, expected) => {
    expect(parseMoney(text, "IDR")).toBe(expected);
  });

  it.each([
    ["12.5", 1_250],
    ["12,50", 1_250],
    ["1,234.56", 123_456],
    ["1.234,56", 123_456],
    ["1,234", 123_400],
    ["12.", 1_200],
    ["0.05", 5],
    ["$ 7", 700],
  ])("reads %j as dollars", (text, expected) => {
    expect(parseMoney(text, "USD")).toBe(expected);
  });

  it.each([
    ["1.5", 1_500],
    ["2,750", 2_750],
    ["1,234.500", 1_234_500],
    ["KD 12", 12_000],
  ])("reads %j as Kuwaiti dinars, which have three decimals", (text, expected) => {
    expect(parseMoney(text, "KWD")).toBe(expected);
  });

  it.each(Object.keys(CURRENCIES) as CurrencyCode[])("round-trips its own output in %s", (code) => {
    for (const minor of [0, 1, 99, 100, 12_345, 9_876_543, MAX_AMOUNT]) {
      expect(parseMoney(formatMoney(minor, code), code)).toBe(minor);
    }
  });
});

describe("currencies", () => {
  const all = Object.entries(CURRENCIES);

  it("cover every national currency, and each sign means one of them", () => {
    expect(all).toHaveLength(154);
    expect(new Set(all.map(([, { symbol }]) => symbol)).size).toBe(all.length);
    for (const code of ["HRK", "BGN", "XAU", "XXX"]) expect(CURRENCIES).not.toHaveProperty(code);
  });

  it("keep the first six as they were", () => {
    expect(all.filter(([code]) => ["IDR", "USD", "JPY", "MYR"].includes(code))).toEqual([
      ["IDR", { symbol: "Rp", decimals: 0, group: ".", steps: [100, 500, 1_000] }],
      ["JPY", { symbol: "¥", decimals: 0, group: ",", steps: [10, 100, 500] }],
      ["MYR", { symbol: "RM", decimals: 2, group: ",", steps: [5, 50, 100] }],
      ["USD", { symbol: "$", decimals: 2, group: ",", steps: [5, 50, 100] }],
    ]);
  });

  it("offer three rising rounding steps that are whole minor units", () => {
    for (const [code, { steps }] of all) {
      expect(steps, code).toHaveLength(3);
      expect(steps.every((step, i) => Number.isInteger(step) && step > (steps[i - 1] ?? 0)), code).toBe(true);
    }
  });
});

describe("percentages and weights", () => {
  it("accepts comma and point", () => {
    expect(parseHundredths("10,5", 10_000)).toBe(1_050);
    expect(parseHundredths("10.5%", 10_000)).toBe(1_050);
    expect(parseHundredths("33,33", 10_000)).toBe(3_333);
    expect(parseHundredths("250", 10_000)).toBe(10_000);
    expect(parseHundredths("", 10_000)).toBe(0);
  });

  it("round-trips every basis point", () => {
    for (let value = 0; value <= 10_000; value++) {
      expect(parseHundredths(formatHundredths(value, true), 10_000)).toBe(value);
    }
  });
});
