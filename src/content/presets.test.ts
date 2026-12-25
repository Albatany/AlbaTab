import { describe, expect, it } from "vitest";
import { computeBill } from "@/lib/calculator/compute";
import { LOCALES } from "@/lib/i18n";
import { decodeBill, encodeBill, MAX_PAYLOAD } from "@/lib/share/codec";
import { preset, PRESET_IDS, type PresetId } from "./presets";

const EXPECTED: Record<PresetId, [grandTotal: number, people: number[]]> = {
  equal: [100_000, [33_334, 33_333, 33_333, 0]],
  items: [316_470, [65_835, 69_300, 112_035, 69_300]],
  percent: [850_000, [340_000, 170_000, 170_000, 170_000]],
  weight: [500_000, [200_000, 100_000, 100_000, 100_000]],
  treat: [780_000, [300_000, 120_000, 120_000, 120_000, 120_000]],
  custom: [415_000, [75_000, 60_000, 140_000, 140_000]],
  settle: [480_000, [120_000, 120_000, 120_000, 120_000]],
  discount: [205_000, [68_333, 68_333, 68_334]],
};

describe.each(PRESET_IDS)("the %s example", (id) => {
  const [grandTotal, people] = EXPECTED[id];

  it.each(LOCALES)("adds up in %s", (locale) => {
    const result = computeBill(preset(id, locale));
    expect(result.grandTotal).toBe(grandTotal);
    expect(result.people.map((p) => p.total)).toEqual(people);
    expect(people.reduce((a, b) => a + b, 0)).toBe(grandTotal);
  });

  it("survives a share link", async () => {
    const bill = preset(id, "id");
    const payload = await encodeBill(bill);
    expect(payload.length).toBeLessThan(MAX_PAYLOAD / 10);
    expect(computeBill((await decodeBill(payload))!)).toEqual(computeBill(bill));
  });
});

it("settles two people's payments with three transfers", () => {
  const { settlement } = computeBill(preset("settle", "id"));
  expect(settlement?.delta).toBe(0);
  expect(settlement?.transfers.map((t) => t.amount).sort()).toEqual([120_000, 60_000, 60_000].sort());
});
