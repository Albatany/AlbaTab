import { describe, expect, it } from "vitest";
import { sanitizeBill } from "@/lib/bill/schema";
import { decodeBill, encodeBill, MAX_PAYLOAD } from "./codec";

const names = ["Andi", "Budi", "Citra", "Dewi", "Eko", "Fajar", "Gita", "Hana", "Indra", "Joko"];
const dishes = ["Nasi goreng kambing", "Sate ayam", "Es teh manis", "Kopi susu gula aren", "Pizza"];

const evening = sanitizeBill({
  version: 1,
  title: "Makan malam di Kemang",
  date: "2026-12-25",
  mode: "items",
  service: 500,
  tax: 1_000,
  people: names.map((name, i) => ({ id: `p${i + 1}`, name, percent: 1_000 })),
  items: Array.from({ length: 15 }, (_, i) => ({
    id: `i${i + 1}`,
    name: dishes[i % 5],
    price: 15_000 + i * 3_500,
    qty: 1 + (i % 3),
    shares: { [`p${1 + (i % 10)}`]: 1, [`p${1 + ((i * 3) % 10)}`]: 1 },
  })),
})!;

const pack = async (text: string) => {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return Buffer.from(await new Response(stream).arrayBuffer()).toString("base64url");
};

describe("share links", () => {
  it("round-trip a full evening", async () => {
    expect(await decodeBill(await encodeBill(evening))).toEqual(evening);
  });

  it("keep percentages and locks only when they count", async () => {
    const people = evening.people.map((p, i) => ({ ...p, percent: i ? 0 : 10_000, locked: !i }));
    const uneven = { ...evening, people };
    expect(await decodeBill(await encodeBill({ ...uneven, mode: "percent" }))).toEqual({
      ...uneven,
      mode: "percent",
    });
    expect(await decodeBill(await encodeBill(uneven))).toEqual(evening);
  });

  it("are URL-safe and short enough to paste in a chat", async () => {
    const text = await encodeBill(evening);
    expect(text).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(text.length).toBeLessThan(900);
  });

  it("survive accents and emoji", async () => {
    const bill = { ...evening, title: "Ngopi 🦓 di Café" };
    expect((await decodeBill(await encodeBill(bill)))?.title).toBe("Ngopi 🦓 di Café");
  });

  it.each([undefined, null, "", "%%%", "abc", ["a"], "A".repeat(MAX_PAYLOAD + 1)])(
    "reject %j",
    async (input) => {
      expect(await decodeBill(input)).toBeNull();
    },
  );

  it("reject a link that was cut off", async () => {
    const text = await encodeBill(evening);
    expect(await decodeBill(text.slice(0, -20))).toBeNull();
  });

  it("reject valid compression that is not a bill", async () => {
    expect(await decodeBill(await pack('{"hello":"world"}'))).toBeNull();
    expect(await decodeBill(await pack("not json"))).toBeNull();
  });

  it("reject a zip bomb before unpacking all of it", async () => {
    const bomb = await pack(`{"version":1,"title":"${"a".repeat(3_000_000)}"}`);
    expect(bomb.length).toBeLessThan(MAX_PAYLOAD);
    expect(await decodeBill(bomb)).toBeNull();
  });
});
