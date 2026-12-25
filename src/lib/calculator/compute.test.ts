import { describe, expect, it } from "vitest";
import { sanitizeBill } from "@/lib/bill/schema";
import { computeBill, payerOf } from "./compute";
import type { Bill, BillResult } from "./types";

/** Short bills: anything left out gets its default. */
const bill = (raw: object): Bill => sanitizeBill({ version: 1, ...raw })!;
const people = (...list: object[]) => list.map((p, i) => ({ id: `p${i + 1}`, ...p }));
const n = (count: number) => people(...Array.from({ length: count }, () => ({})));
const totals = (r: BillResult) => r.people.map((p) => p.total);
const exact = (r: BillResult) => r.people.map((p) => p.exact);
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe("equal", () => {
  it("splits evenly and keeps every rupiah", () => {
    const r = computeBill(bill({ amount: 100_000, people: n(3) }));
    expect(totals(r)).toEqual([33_334, 33_333, 33_333]);
    expect(r.grandTotal).toBe(100_000);
  });

  it("leaves excluded people out", () => {
    const r = computeBill(bill({ amount: 90_000, people: people({}, { excluded: true }, {}) }));
    expect(totals(r)).toEqual([45_000, 0, 45_000]);
    expect(r.people.map((p) => p.share)).toEqual([5_000, 0, 5_000]);
  });

  it("ignores the exclusions when nobody would be left", () => {
    const r = computeBill(
      bill({ amount: 90_000, people: people({ excluded: true }, { excluded: true }) }),
    );
    expect(totals(r)).toEqual([45_000, 45_000]);
  });
});

describe("items", () => {
  const cafe = {
    mode: "items",
    people: n(3),
    items: [
      { id: "i1", name: "Nasi goreng", price: 45_000, shares: { p1: 1 } },
      { id: "i2", name: "Pizza", price: 120_000 },
      { id: "i3", name: "Kopi susu", price: 25_000, qty: 2, shares: { p2: 1, p3: 1 } },
    ],
  };

  it("charges own orders, shared dishes and whole-table dishes", () => {
    const r = computeBill(bill(cafe));
    expect(r.subtotal).toBe(215_000);
    expect(r.people.map((p) => p.base)).toEqual([85_000, 65_000, 65_000]);
    expect(r.items.map((i) => i.shares)).toEqual([
      [45_000, 0, 0],
      [40_000, 40_000, 40_000],
      [0, 25_000, 25_000],
    ]);
  });

  it("spreads service and PB1 by what each person ordered", () => {
    const r = computeBill(bill({ ...cafe, service: 500, tax: 1_000 }));
    expect([r.service, r.tax, r.grandTotal]).toEqual([10_750, 22_575, 248_325]);
    expect(totals(r)).toEqual([98_175, 75_075, 75_075]);
  });

  it("supports uneven portions", () => {
    const r = computeBill(
      bill({
        mode: "items",
        people: n(3),
        items: [{ id: "i1", price: 90_000, shares: { p1: 2, p2: 1 } }],
      }),
    );
    expect(totals(r)).toEqual([60_000, 30_000, 0]);
  });

  it("lets people opt out of a category on whole-table dishes only", () => {
    const r = computeBill(
      bill({
        mode: "items",
        people: people({}, { skips: ["alcohol"] }, {}),
        items: [
          { id: "i1", price: 90_000 },
          { id: "i2", price: 100_000, category: "alcohol" },
          { id: "i3", price: 10_000, category: "alcohol", shares: { p2: 1 } },
        ],
      }),
    );
    expect(totals(r)).toEqual([80_000, 40_000, 80_000]);
  });

  it("charges the whole table when everybody opted out", () => {
    const r = computeBill(
      bill({
        mode: "items",
        people: people({ skips: ["drink"] }, { skips: ["drink"] }),
        items: [{ id: "i1", price: 50_000, category: "drink" }],
      }),
    );
    expect(totals(r)).toEqual([25_000, 25_000]);
  });

  it("spreads leftover rupiah over different people from dish to dish", () => {
    const items = [1, 2, 3].map((i) => ({ id: `i${i}`, price: 100 }));
    const r = computeBill(bill({ mode: "items", people: n(3), items }));
    expect(totals(r)).toEqual([100, 100, 100]);
  });

  it("works without any dish", () => {
    const r = computeBill(bill({ mode: "items", people: n(2), service: 500, tax: 1_000 }));
    expect(r.grandTotal).toBe(0);
    expect(totals(r)).toEqual([0, 0]);
  });
});

describe("percent", () => {
  it("follows the percentages", () => {
    const list = people({ percent: 4_000 }, { percent: 3_500 }, { percent: 2_500 });
    const r = computeBill(bill({ mode: "percent", amount: 200_000, people: list }));
    expect(totals(r)).toEqual([80_000, 70_000, 50_000]);
  });

  it("splits proportionally while the total is not 100%", () => {
    const list = people({ percent: 2_000 }, { percent: 3_000 });
    const r = computeBill(bill({ mode: "percent", amount: 100_000, people: list }));
    expect(totals(r)).toEqual([40_000, 60_000]);
  });

  it("falls back to equal when every percentage is 0", () => {
    const r = computeBill(bill({ mode: "percent", amount: 100_000, people: n(2) }));
    expect(totals(r)).toEqual([50_000, 50_000]);
  });
});

describe("weight", () => {
  it("follows the ratio", () => {
    const list = people({ weight: 200 }, { weight: 100 }, { weight: 100 });
    const r = computeBill(bill({ mode: "weight", amount: 400_000, people: list }));
    expect(totals(r)).toEqual([200_000, 100_000, 100_000]);
    expect(r.people.map((p) => p.share)).toEqual([5_000, 2_500, 2_500]);
  });

  it("accepts fractional weights", () => {
    const list = people({ weight: 50 }, { weight: 100 }, { weight: 150 });
    const r = computeBill(bill({ mode: "weight", amount: 300_000, people: list }));
    expect(totals(r)).toEqual([50_000, 100_000, 150_000]);
  });

  it("falls back to equal when the total weight is 0", () => {
    const list = people({ weight: 0 }, { weight: 0 });
    const r = computeBill(bill({ mode: "weight", amount: 80_000, people: list }));
    expect(totals(r)).toEqual([40_000, 40_000]);
  });
});

describe("treat", () => {
  const treat = (amount: number, list: object[], extra: object = {}) =>
    computeBill(bill({ mode: "treat", amount, people: people(...list), ...extra }));

  it("takes a fixed amount off first and splits the rest among the guests", () => {
    const r = treat(1_000_000, [{ treatValue: 250_000 }, {}, {}, {}]);
    expect(totals(r)).toEqual([250_000, 250_000, 250_000, 250_000]);
    expect(r.people[0].covered).toBe(250_000);
  });

  it("covers a percentage of the final total, tax included", () => {
    const host = { treatKind: "percent", treatValue: 5_000 };
    const r = treat(800_000, [host, {}, {}, {}, {}], { tax: 1_000 });
    expect(r.grandTotal).toBe(880_000);
    expect(totals(r)).toEqual([440_000, 110_000, 110_000, 110_000, 110_000]);
  });

  it("lets a host share the rest too", () => {
    const r = treat(300_000, [{ treatValue: 100_000, treatJoins: true }, {}]);
    expect(totals(r)).toEqual([200_000, 100_000]);
  });

  it("never covers more than the bill", () => {
    expect(totals(treat(500_000, [{ treatValue: 1_000_000 }, {}, {}]))).toEqual([500_000, 0, 0]);
    const half = { treatKind: "percent", treatValue: 5_000 };
    expect(totals(treat(500_000, [{ treatValue: 300_000 }, half, {}]))).toEqual([
      300_000, 200_000, 0,
    ]);
  });

  it("shares what is left between the hosts when there are no guests", () => {
    const r = treat(300_000, [{ treatValue: 100_000 }, { treatValue: 50_000 }]);
    expect(totals(r)).toEqual([175_000, 125_000]);
  });

  it("splits the rest by percentage or weight", () => {
    const host = { treatValue: 100_000 };
    const byPercent = [host, { percent: 7_500 }, { percent: 2_500 }];
    expect(totals(treat(500_000, byPercent, { treatSplit: "percent" }))).toEqual([
      100_000, 300_000, 100_000,
    ]);
    const byWeight = [host, { weight: 300 }, { weight: 100 }];
    expect(totals(treat(500_000, byWeight, { treatSplit: "weight" }))).toEqual([
      100_000, 300_000, 100_000,
    ]);
  });
});

describe("custom", () => {
  const custom = (...fixed: (number | null)[]) =>
    computeBill(
      bill({ mode: "custom", amount: 300_000, people: people(...fixed.map((f) => ({ fixed: f }))) }),
    );

  it("shares the leftover among people without an amount", () => {
    const r = custom(120_000, null, null);
    expect(totals(r)).toEqual([120_000, 90_000, 90_000]);
    expect(r.unassigned).toBe(0);
  });

  it("reports what is still missing", () => {
    expect(custom(100_000, 150_000).unassigned).toBe(50_000);
  });

  it("reports what is over, and the others pay nothing", () => {
    const r = custom(200_000, 150_000, null);
    expect(r.unassigned).toBe(-50_000);
    expect(totals(r)).toEqual([200_000, 150_000, 0]);
  });

  it("keeps typed amounts exact even with rounding on", () => {
    const r = computeBill(
      bill({
        mode: "custom",
        amount: 100_000,
        rounding: { step: 1_000, dir: "up" },
        people: people({ fixed: 33_350 }, {}, {}),
      }),
    );
    expect(totals(r)).toEqual([33_350, 34_000, 34_000]);
    expect(r.surplus).toBe(1_350);
  });

  it("shows no share for people who owe nothing", () => {
    expect(custom(0, 0).people.map((p) => p.share)).toEqual([0, 0]);
  });
});

describe("discount", () => {
  const discounted = (amount: number, discount: object) =>
    computeBill(bill({ amount, people: n(2), discount })).discount;

  it("applies a percentage with a maximum", () => {
    const promo = { kind: "percent", value: 3_000, cap: 50_000 };
    expect(discounted(300_000, promo)).toBe(50_000);
    expect(discounted(100_000, promo)).toBe(30_000);
  });

  it("treats a cap of 0 as no cap", () => {
    expect(discounted(300_000, { kind: "percent", value: 3_000, cap: 0 })).toBe(90_000);
  });

  it("never goes below zero", () => {
    const r = computeBill(
      bill({ amount: 50_000, people: n(3), discount: { kind: "amount", value: 80_000 }, tax: 1_000 }),
    );
    expect([r.discount, r.grandTotal]).toEqual([50_000, 0]);
    expect(totals(r)).toEqual([0, 0, 0]);
  });

  it("handles a 100% discount with fees on top", () => {
    const r = computeBill(
      bill({
        amount: 50_000,
        people: n(2),
        discount: { kind: "percent", value: 10_000 },
        service: 500,
        tax: 1_000,
        fees: [{ id: "f1", amount: 10_000 }],
      }),
    );
    expect(totals(r)).toEqual([5_000, 5_000]);
  });

  it("is shared in proportion to the orders", () => {
    const r = computeBill(
      bill({
        mode: "items",
        people: n(2),
        items: [
          { id: "i1", price: 150_000, shares: { p1: 1 } },
          { id: "i2", price: 50_000, shares: { p2: 1 } },
        ],
        discount: { kind: "amount", value: 40_000 },
      }),
    );
    expect(r.people.map((p) => p.discount)).toEqual([30_000, 10_000]);
  });
});

describe("tax order", () => {
  const order = (taxBase: string) => {
    const r = computeBill(
      bill({
        amount: 200_000,
        people: n(2),
        discount: { kind: "percent", value: 1_000 },
        service: 500,
        tax: 1_000,
        taxBase,
      }),
    );
    return [r.discount, r.service, r.tax, r.grandTotal];
  };

  it("defaults to subtotal - discount + service", () => {
    expect(order("net")).toEqual([20_000, 9_000, 18_900, 207_900]);
  });

  it("can tax before the discount", () => {
    expect(order("gross")).toEqual([20_000, 10_000, 21_000, 211_000]);
  });

  it("can tax the menu subtotal only", () => {
    expect(order("subtotal")).toEqual([20_000, 10_000, 20_000, 210_000]);
  });

  it("can charge service on the price before the discount", () => {
    expect(order("listed")).toEqual([20_000, 10_000, 19_000, 209_000]);
  });

  it.each([
    ["net", 92_400],
    ["listed", 93_500],
  ])("agrees with the Jakarta tax office's own example (%s)", (taxBase, grandTotal) => {
    const discount = { kind: "percent", value: 2_000 };
    const jaenab = { amount: 100_000, people: n(2), discount, service: 500, tax: 1_000, taxBase };
    expect(computeBill(bill(jaenab)).grandTotal).toBe(grandTotal);
  });
});

describe("extra fees", () => {
  const items = [
    { id: "i1", price: 75_000, shares: { p1: 1 } },
    { id: "i2", price: 25_000, shares: { p2: 1 } },
  ];

  it("splits them equally or proportionally", () => {
    const fees = [
      { id: "f1", amount: 10_000, split: "equal" },
      { id: "f2", amount: 20_000, split: "proportional" },
    ];
    const r = computeBill(bill({ mode: "items", people: n(2), items, fees }));
    expect(r.people.map((p) => p.fees)).toEqual([20_000, 10_000]);
  });

  it("does not charge people who had nothing", () => {
    const r = computeBill(
      bill({ mode: "items", people: n(3), items, fees: [{ id: "f1", amount: 10_000 }] }),
    );
    expect(r.people.map((p) => p.fees)).toEqual([5_000, 5_000, 0]);
  });

  it("splits a bill that only has fees", () => {
    const r = computeBill(bill({ people: n(2), fees: [{ id: "f1", amount: 9_000 }] }));
    expect(totals(r)).toEqual([4_500, 4_500]);
  });
});

describe("smart rounding", () => {
  const rounded = (step: number, dir: string) => {
    const r = computeBill(bill({ amount: 100_000, people: n(3), rounding: { step, dir } }));
    return [...totals(r), r.surplus];
  };

  it.each([
    [0, "up", [33_334, 33_333, 33_333, 0]],
    [100, "up", [33_400, 33_400, 33_400, 200]],
    [500, "up", [33_500, 33_500, 33_500, 500]],
    [1_000, "up", [34_000, 34_000, 34_000, 2_000]],
    [1_000, "nearest", [33_000, 33_000, 33_000, -1_000]],
    [100, "nearest", [33_300, 33_300, 33_300, -100]],
  ])("step %i, %s", (step, dir, expected) => {
    expect(rounded(step, dir)).toEqual(expected);
  });

  it("leaves round amounts alone", () => {
    const r = computeBill(bill({ amount: 100_000, people: n(2), rounding: { step: 1_000 } }));
    expect([...totals(r), r.surplus]).toEqual([50_000, 50_000, 0]);
  });
});

describe("paid by", () => {
  it("merges a couple into one payable line and keeps both breakdowns", () => {
    const r = computeBill(bill({ amount: 300_000, people: people({}, { paidBy: "p1" }, {}) }));
    expect(totals(r)).toEqual([100_000, 100_000, 100_000]);
    expect(r.payables).toEqual([
      { id: "p1", members: ["p1", "p2"], total: 200_000 },
      { id: "p3", members: ["p3"], total: 100_000 },
    ]);
  });

  it("follows chains and ignores circles", () => {
    const chain = bill({ people: people({}, { paidBy: "p1" }, { paidBy: "p2" }) }).people;
    expect(payerOf("p3", chain)).toBe("p1");
    const circle = bill({ people: people({ paidBy: "p2" }, { paidBy: "p1" }) }).people;
    expect([payerOf("p1", circle), payerOf("p2", circle)]).toEqual(["p1", "p2"]);
  });
});

describe("multi-payer settlement", () => {
  it("shows who transfers to whom", () => {
    const list = people({ paid: 300_000 }, { paid: 100_000 }, {}, {});
    const r = computeBill(bill({ amount: 400_000, people: list, settle: true }));
    expect(r.settlement).toEqual({
      paid: 400_000,
      delta: 0,
      transfers: [
        { from: "p3", to: "p1", amount: 100_000 },
        { from: "p4", to: "p1", amount: 100_000 },
      ],
    });
  });

  it("waits until the payments add up to the bill", () => {
    const list = people({ paid: 150_000 }, {});
    const r = computeBill(bill({ amount: 200_000, people: list, settle: true }));
    expect(r.settlement).toEqual({ paid: 150_000, delta: 50_000, transfers: [] });
  });

  it("gives the rounding difference to whoever paid the most", () => {
    const list = people({ paid: 100_000 }, {}, {});
    const r = computeBill(
      bill({ amount: 100_000, people: list, settle: true, rounding: { step: 1_000 } }),
    );
    expect(r.settlement?.transfers.map((x) => x.amount)).toEqual([34_000, 34_000]);
  });

  it("settles per payer when a couple is merged", () => {
    const list = people({ paid: 300_000 }, {}, { paidBy: "p2" });
    const r = computeBill(bill({ amount: 300_000, people: list, settle: true }));
    expect(r.settlement?.transfers).toEqual([{ from: "p2", to: "p1", amount: 200_000 }]);
  });

  it("stays quiet when custom amounts do not match the bill", () => {
    const list = people({ fixed: 10_000, paid: 100_000 }, { fixed: 20_000 });
    const r = computeBill(bill({ mode: "custom", amount: 100_000, people: list, settle: true }));
    expect(r.settlement?.transfers).toEqual([]);
  });
});

describe("edge cases", () => {
  it("handles an empty table", () => {
    const r = computeBill({ ...bill({ amount: 50_000, people: n(2) }), people: [] });
    expect(r.people).toEqual([]);
    expect(r.unassigned).toBe(50_000);
  });

  it.each(["equal", "items", "percent", "weight", "treat", "custom"])(
    "gives zeros for an empty bill in %s mode",
    (mode) => {
      const r = computeBill(bill({ mode, people: n(2), service: 500, tax: 1_100, settle: true }));
      expect(r.grandTotal).toBe(0);
      expect(totals(r)).toEqual([0, 0]);
      expect(r.settlement?.transfers).toEqual([]);
    },
  );

  it("stays exact at the input ceiling", () => {
    const r = computeBill(
      bill({ amount: 999_999_999_999, people: n(7), service: 10_000, tax: 10_000 }),
    );
    expect(r.grandTotal).toBe(3_999_999_999_996);
    expect(sum(exact(r))).toBe(r.grandTotal);
  });

  it("uses cents for dollars and whole units for yen", () => {
    expect(totals(computeBill(bill({ currency: "USD", amount: 10_000, people: n(3) })))).toEqual([
      3_334, 3_333, 3_333,
    ]);
    expect(totals(computeBill(bill({ currency: "JPY", amount: 1_000, people: n(3) })))).toEqual([
      334, 333, 333,
    ]);
  });
});
