import { expect, it } from "vitest";
import { CURRENCIES } from "@/lib/calculator/currencies";
import { ART, SIGNS } from "./pixels";

it.each(Object.entries(ART))("%s is a square of known tones", (_, art) => {
  const rows = art.trim().split("\n");
  expect(rows.map((row) => row.length)).toEqual(rows.map(() => rows.length));
  expect(art).toMatch(/^[.#:$+%k\n]+$/);
});

it("can strike a coin for every currency", () => {
  const signs = Object.entries(CURRENCIES).flatMap(([code, { symbol }]) => [...code, ...symbol]);
  expect(signs.filter((sign) => !SIGNS[sign])).toEqual([]);
  for (const sign of Object.values(SIGNS)) {
    const widths = new Set(sign.split(" ").map((row) => row.length));
    expect(widths.size).toBe(1);
  }
});
