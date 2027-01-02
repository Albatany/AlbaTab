import { describe, expect, it } from "vitest";
import { sanitizeBill } from "@/lib/bill/schema";
import { addPeople, createBill, isPristine, removePerson, updatePerson } from "@/lib/bill/state";
import { computeBill } from "@/lib/calculator/compute";
import type { Bill } from "@/lib/calculator/types";
import { getDict, LOCALES } from "@/lib/i18n";
import { decodeBill, encodeBill } from "@/lib/share/codec";
import { whatsappText } from "@/lib/share/whatsapp";
import { loadBill, saveBill, STORAGE_KEY, TTL_MS } from "@/lib/storage/bill-storage";
import { dueOf, progressOf, toggleSettled } from "../settled";
import { setSound, soundOn } from "../sfx";

const NOW = 1_798_900_000_000;
const PICTURE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

/** Exactly what the first version wrote into the browser. */
const V1 = `{"version":1,"lastActiveAt":${NOW - 1_000},"state":{"version":1,"title":"Makan malam","date":"2026-12-25","currency":"IDR","mode":"equal","treatSplit":"equal","amount":400000,"people":[{"id":"p1","name":"Andi","excluded":false,"percent":5000,"locked":false,"weight":100,"fixed":null,"treatKind":"amount","treatValue":0,"treatJoins":false,"skips":[],"paidBy":null,"paid":0},{"id":"p2","name":"Budi","excluded":false,"percent":5000,"locked":false,"weight":100,"fixed":null,"treatKind":"amount","treatValue":0,"treatJoins":false,"skips":[],"paidBy":null,"paid":0}],"items":[],"discount":{"kind":"percent","value":0,"cap":0},"service":0,"tax":0,"taxBase":"net","fees":[],"rounding":{"step":0,"dir":"up"},"settle":false,"payment":{"method":"","number":"","holder":""}}}`;

function browser(saved?: string) {
  const data = new Map(saved === undefined ? [] : [[STORAGE_KEY, saved]]);
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}
const loaded = (store: ReturnType<typeof browser>, now = NOW) => {
  const found = loadBill(store, now);
  return found.status === "ok" ? found.bill : found.status;
};

const four: Bill = {
  ...addPeople({ ...createBill("2027-01-02"), amount: 400_000 }, ["", ""]),
  qrisDataUrl: PICTURE,
  settledByParticipantId: { p1: true, p3: true },
};

describe("a bill saved by the first version", () => {
  it("opens exactly as it was, without any of the new fields", () => {
    expect(loaded(browser(V1))).toEqual(JSON.parse(V1).state);
    expect(Object.keys(loaded(browser(V1)))).toEqual(Object.keys(JSON.parse(V1).state));
  });

  it("keeps the strict 48 hours", () => {
    expect(TTL_MS).toBe(172_800_000);
    expect(loaded(browser(V1), NOW - 1_000 + TTL_MS)).toMatchObject({ title: "Makan malam" });
    expect(loaded(browser(V1), NOW - 1_000 + TTL_MS + 1)).toBe("expired");
  });

  it("is saved without the new fields until one is used", () => {
    const store = browser(V1);
    saveBill(store, loaded(store) as Bill, NOW);
    expect(JSON.parse(store.data.get(STORAGE_KEY)!).state).toEqual(JSON.parse(V1).state);
  });
});

describe("sound", () => {
  it("is off for everybody who never asked for it, and is no part of a bill", () => {
    expect(soundOn()).toBe(false);
    setSound(true);
    expect(soundOn()).toBe(true);
    setSound(false);
    expect(soundOn()).toBe(false);
    expect(V1).not.toContain("sfx");
  });
});

describe("the new fields", () => {
  it("come back after a reload", () => {
    const store = browser();
    saveBill(store, four, NOW);
    expect(loaded(store)).toEqual(four);
  });

  it("are gone for good after 48 hours without use", () => {
    const store = browser();
    saveBill(store, four, NOW);
    expect(loaded(store, NOW + TTL_MS + 1)).toBe("expired");
    expect([...store.data.values()].join()).not.toContain("base64");
  });

  it("are gone with a new bill", () => {
    const store = browser();
    saveBill(store, four, NOW);
    saveBill(store, createBill("2027-01-02"), NOW);
    expect([...store.data.values()].join()).not.toMatch(/base64|settledBy/);
  });

  it.each([
    ["a script", "data:text/html;base64,PHNjcmlwdD4="],
    ["a drawing that can carry one", "data:image/svg+xml;base64,PHN2Zz4="],
    ["an address", "https://example.com/qris.png"],
    ["something unquoted", 'data:image/png;base64,iVBO" onerror="x'],
    ["far too much", `data:image/png;base64,${"A".repeat(2_000_000)}`],
    ["no text", 42],
  ])("drop a picture that is %s", (_, qrisDataUrl) => {
    const store = browser(JSON.stringify({ version: 1, lastActiveAt: NOW, state: { ...four, qrisDataUrl } }));
    expect(loaded(store)).not.toHaveProperty("qrisDataUrl");
  });

  it("drop stamps for people who are not there", () => {
    const stamps = { p1: true, p9: true, p2: "yes", constructor: true };
    const bill = sanitizeBill({ ...four, settledByParticipantId: stamps })!;
    expect(bill.settledByParticipantId).toEqual({ p1: true });
    for (const broken of [null, [], "p1", { p9: true }]) {
      expect(sanitizeBill({ ...four, settledByParticipantId: broken })).not.toHaveProperty("settledByParticipantId");
    }
  });
});

describe("a shared link", () => {
  it("carries the stamps", async () => {
    const shared = await decodeBill(await encodeBill(four));
    expect(shared?.settledByParticipantId).toEqual({ p1: true, p3: true });
  });

  it("never carries the QRIS, neither out nor in", async () => {
    const link = await encodeBill(four);
    const { qrisDataUrl, ...without } = four;
    expect(qrisDataUrl).toBe(PICTURE);
    expect(link).toBe(await encodeBill(without));
    expect(await decodeBill(link)).not.toHaveProperty("qrisDataUrl");
    expect(sanitizeBill(four)).not.toHaveProperty("qrisDataUrl");
  });
});

describe("stamping", () => {
  const plain = { ...createBill("2027-01-02"), amount: 300_000 };

  it("leaves no trace when it is taken back", () => {
    expect(toggleSettled(toggleSettled(plain, "p1"), "p1")).toEqual(plain);
    const fresh = createBill("2027-01-02");
    expect(isPristine(toggleSettled(toggleSettled(fresh, "p2"), "p2"))).toBe(true);
    expect(isPristine(toggleSettled(fresh, "p2"))).toBe(false);
  });

  it("does not pass to whoever joins after somebody left", () => {
    const left = removePerson(toggleSettled(four, "p4"), "p4");
    expect(addPeople(left, ["Eko"]).people.at(-1)!.id).toBe("p4");
    expect(addPeople(left, ["Eko"]).settledByParticipantId).toEqual({ p1: true, p3: true });
    expect(removePerson(removePerson(four, "p1"), "p3")).not.toHaveProperty("settledByParticipantId");
  });

  it("counts who is done and what is left", () => {
    expect(progressOf(four, computeBill(four))).toEqual({ done: 2, of: 4, left: 200_000 });
    expect(progressOf(plain, computeBill(plain))).toEqual({ done: 0, of: 2, left: 300_000 });
  });

  it("leaves out who has nothing to pay, and counts a couple once", () => {
    const out = updatePerson(four, "p1", { excluded: true });
    expect(progressOf(out, computeBill(out))).toMatchObject({ done: 1, of: 3 });
    const couple = updatePerson(four, "p2", { paidBy: "p1" });
    expect(progressOf(couple, computeBill(couple))).toEqual({ done: 2, of: 3, left: 100_000 });
  });

  it("counts transfers once somebody has paid at the till", () => {
    const paid = updatePerson({ ...four, settle: true }, "p4", { paid: 400_000 });
    const result = computeBill(paid);
    expect(["p1", "p2", "p3", "p4"].map((id) => dueOf(result, id))).toEqual([100_000, 100_000, 100_000, 0]);
    expect(progressOf(paid, result)).toEqual({ done: 2, of: 3, left: 100_000 });
  });
});

describe.each(LOCALES)("the WhatsApp text (%s)", (locale) => {
  const t = getDict(locale);
  const text = (bill: Bill) => whatsappText(bill, computeBill(bill), t);

  it("marks who has paid and who has not, once anybody has", () => {
    const summary = text(four);
    expect(summary.match(/✅/g)).toHaveLength(2);
    expect(summary.match(/⏳/g)).toHaveLength(2);
    expect(summary).toContain(t.settled.progress(2, 4, "Rp200.000"));
    expect(summary).not.toContain("base64");
  });

  it("stays as it was while nobody has", () => {
    const { settledByParticipantId, ...nobody } = four;
    expect(settledByParticipantId).toBeDefined();
    expect(text(nobody)).not.toMatch(/✅|⏳/);
  });
});
