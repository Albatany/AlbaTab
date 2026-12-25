import { describe, expect, it } from "vitest";
import { sanitizeBill } from "@/lib/bill/schema";
import { LOCALES } from "@/lib/i18n";
import { computeBill } from "@/lib/calculator/compute";
import { film } from "./films";
import { preset, PRESET_IDS, type ExampleId } from "./presets";
import { tutorial } from "./tutorial";

const IDS: ExampleId[] = ["basics", ...PRESET_IDS];

describe.each(LOCALES)("the films in %s", (locale) => {
  it.each(IDS)("%s ends on the example, and shows only bills that can exist", (id) => {
    const frames = film(id, locale);
    expect(frames.at(-1)!.bill).toEqual(preset(id, locale));
    for (const { bill } of frames) expect(sanitizeBill(bill)).toEqual(bill);
  });

  it.each(IDS)("%s goes through the steps in order and is over in 12 seconds", (id) => {
    const { basics, guides } = tutorial[locale];
    const { length } = guides.find((guide) => guide.id === id)?.steps ?? basics.steps;
    const steps = film(id, locale).map((frame) => frame.step);
    expect(steps).toEqual([...steps].sort());
    expect(steps.at(-1)).toBeLessThan(length);
    expect(film(id, locale).reduce((sum, { ms }) => sum + ms, 0)).toBeLessThan(12_000);
  });
});

it("splits the bill of the four steps without a remainder", () => {
  const { grandTotal, people } = computeBill(preset("basics", "id"));
  expect([grandTotal, ...people.map((p) => p.total)]).toEqual([346_500, 115_500, 115_500, 115_500]);
});
