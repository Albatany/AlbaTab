import { setPercent, toggleLock, toggleShare, updatePerson } from "@/lib/bill/state";
import { formatPercent, nameOf } from "@/lib/bill/summary";
import { formatHundredths } from "@/lib/calculator/money";
import type { Bill, Item, Person } from "@/lib/calculator/types";
import { getDict, type Dict, type Locale } from "@/lib/i18n";
import { preset, type ExampleId } from "./presets";

/*
 * The guide works its own examples. A film is a list of things a hand does to the real controls: it
 * goes to one, and the bill changes once per key press or per bit of a drag. Every film ends on the
 * example as the page shows it, so nothing jumps when it is over.
 */

type Change = (bill: Bill) => Bill;

/** Which step of the lesson, which control (by name, after its group if the name repeats), and what it does. */
type Action = readonly [step: number, at: readonly string[], ...changes: Change[]];

export interface Frame {
  step: number;
  at: readonly string[];
  bill: Bill;
  /** The hand is on its way to the control, or is pressing it. */
  hand?: "going" | "pressing";
  ms: number;
}

const patch = (change: Partial<Bill>): Change => (bill) => ({ ...bill, ...change });
const person = (id: string, change: Partial<Person>): Change => (bill) => updatePerson(bill, id, change);
const dish = (index: number, change: (item: Item) => Item): Change => (bill) => ({
  ...bill,
  items: bill.items.map((item, i) => (i === index ? change(item) : item)),
});

/** What a field holds after each key press: A, An, And, Andi. */
const letters = (text: string) => [...text].map((_, i) => text.slice(0, i + 1));
const digits = (value: number) => letters(String(value)).map(Number);

/** A slider moved one percent at a time. */
const drag = (id: string, from: number, to: number): Change[] =>
  Array.from({ length: Math.abs(to - from) / 100 }, (_, i) => (bill) =>
    setPercent(bill, id, from + Math.sign(to - from) * 100 * (i + 1), [id]),
  );

/** How each example starts, and what the hand does until it looks like `done` again. */
const SCRIPTS: Record<ExampleId, (t: Dict, done: Bill) => readonly [Change, ...Action[]]> = {
  basics: (t, { amount, service, tax, people }) => [
    patch({ amount: 0, service: 0, tax: 0, people: people.map((p) => ({ ...p, name: "" })) }),
    ...people.map(
      ({ id, name }, i): Action => [
        0,
        [t.people.nameLabel(i + 1)],
        ...letters(name).map((text) => person(id, { name: text })),
      ],
    ),
    [1, [t.amount.label], ...digits(amount).map((typed) => patch({ amount: typed }))],
    [2, [t.charges.service, formatPercent(service, t)], patch({ service })],
    [2, [t.charges.tax, formatPercent(tax, t)], patch({ tax })],
    [3, [people[2].name]],
  ],

  equal: (t, { amount, people: [, , , guest] }) => [
    (bill) => updatePerson({ ...bill, amount: 0 }, guest.id, { excluded: false }),
    [0, [t.amount.label], ...digits(amount).map((typed) => patch({ amount: typed }))],
    [1, [guest.name], person(guest.id, { excluded: true })],
  ],

  items: (t, done) => [
    (bill) => ({
      ...bill,
      items: bill.items.map((item, i) => ({ ...item, price: i ? item.price : 0, shares: {} })),
    }),
    [
      0,
      [`${t.items.price}, ${done.items[0].name}`],
      ...digits(done.items[0].price).map((price) => dish(0, (item) => ({ ...item, price }))),
    ],
    ...done.items.flatMap(({ name, shares }, i) =>
      Object.keys(shares).map(
        (id): Action => [
          1,
          [`${t.items.sharedBy}, ${name}`, nameOf(done, id, t)],
          dish(i, (item) => toggleShare(item, id)),
        ],
      ),
    ),
  ],

  percent: (t, { people: [boss, next, ...others] }) => [
    patch({
      people: [boss, next, ...others].map((p) => ({ ...p, percent: 2_500, locked: false })),
    }),
    [0, [t.percent.slider(boss.name)], ...drag(boss.id, 2_500, boss.percent)],
    [1, [t.percent.lock(boss.name)], (bill) => toggleLock(bill, boss.id)],
    [1, [t.percent.slider(next.name)], ...drag(next.id, next.percent, 3_600)],
    [1, [t.percent.slider(next.name)], ...drag(next.id, 3_600, next.percent)],
  ],

  weight: (t, { people: [senior] }) => {
    const choice = (weight: number) => [
      t.weight.preset(senior.name, `${formatHundredths(weight, t.decimalComma)}x`),
    ];
    return [
      person(senior.id, { weight: 100 }),
      [0, choice(100)],
      [1, choice(150), person(senior.id, { weight: 150 })],
      [1, choice(senior.weight), person(senior.id, { weight: senior.weight })],
      [2, [formatPercent(4_000, t)]],
    ];
  },

  treat: (t, { people: [host] }) => [
    person(host.id, { treatValue: 100_000 }),
    [
      0,
      [t.treat.amount(host.name)],
      ...digits(host.treatValue).map((treatValue) => person(host.id, { treatValue })),
    ],
    [1, [t.treat.joins], person(host.id, { treatJoins: true })],
    [1, [t.treat.joins], person(host.id, { treatJoins: false })],
    [2, [t.treat.rest, t.treat.split.equal]],
  ],

  custom: (t, { people }) => [
    patch({ people: people.map((p) => ({ ...p, fixed: null })) }),
    ...people
      .filter((p) => p.fixed !== null)
      .map(
        ({ id, name, fixed }): Action => [
          0,
          [t.custom.amount(name)],
          ...digits(fixed!).map((typed) => person(id, { fixed: typed })),
        ],
      ),
    [1, [t.custom.amount(people[2].name)]],
  ],

  settle: (t, { people }) => [
    patch({ settle: false, people: people.map((p) => ({ ...p, paid: 0 })) }),
    [0, [t.settle.toggle], patch({ settle: true })],
    [
      1,
      [t.settle.paid(people[0].name)],
      ...digits(people[0].paid).map((paid) => person(people[0].id, { paid })),
    ],
    [1, [t.settle.restLabel(people[1].name)], person(people[1].id, { paid: people[1].paid })],
    [2, []],
  ],

  discount: (t, { discount, fees: [fee] }) => [
    patch({ discount: { ...discount, value: 1_000, cap: 0 }, fees: [{ ...fee, amount: 0 }] }),
    [
      0,
      [t.charges.discount],
      ...digits(discount.value / 100).map((percent) =>
        patch({ discount: { ...discount, value: percent * 100, cap: 0 } }),
      ),
    ],
    [
      1,
      [t.charges.cap],
      ...digits(discount.cap).map((cap) => patch({ discount: { ...discount, cap } })),
    ],
    [
      2,
      [t.charges.feeAmount(fee.name)],
      ...digits(fee.amount).map((amount) => patch({ fees: [{ ...fee, amount }] })),
    ],
  ],
};

export function film(id: ExampleId, locale: Locale): Frame[] {
  const done = preset(id, locale);
  const [start, ...actions] = SCRIPTS[id](getDict(locale), done);
  let bill = start(done);
  const frames: Frame[] = [{ step: 0, at: [], bill, ms: 600 }];
  actions.forEach(([step, at, ...changes], i) => {
    frames.push({ step, at, bill, hand: "going", ms: 550 });
    for (const change of changes) {
      bill = change(bill);
      // One tap can be seen, typing keeps its rhythm, and a long drag does not drag on.
      const ms = changes.length > 1 ? Math.min(85, 1_200 / changes.length) : 220;
      frames.push({ step, at, bill, hand: "pressing", ms });
    }
    // Time to see what changed, longer when the next step is about something else.
    frames.push({ step, at, bill, ms: actions[i + 1]?.[0] === step ? 300 : 1_000 });
  });
  return [...frames, { step: frames.at(-1)!.step, at: [], bill, ms: 300 }];
}
