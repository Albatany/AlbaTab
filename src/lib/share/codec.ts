import { sanitizeBill } from "@/lib/bill/schema";
import { createBill, createItem, createPerson } from "@/lib/bill/state";
import type { Bill } from "@/lib/calculator/types";

/** Longest `?d=` value accepted (hosts cap whole URLs near 14 KB), and the most it may unpack to. */
export const MAX_PAYLOAD = 12_000;
const MAX_JSON = 200_000;

/** Fields that still have their default value are left out and restored by `sanitizeBill`. */
function trim(value: object, defaults: object): object {
  const reference = defaults as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(value).filter(([key, v]) => JSON.stringify(v) !== JSON.stringify(reference[key])),
  );
}

function compact(bill: Bill): object {
  // Percentages exist in every mode but only count in these, and they make links a lot longer.
  const usesPercent =
    bill.mode === "percent" || (bill.mode === "treat" && bill.treatSplit === "percent");
  return {
    ...trim(bill, createBill()),
    version: 1,
    // Links are opened on a server, and this picture never leaves the device it was chosen on.
    qrisDataUrl: undefined,
    people: bill.people.map((p) => ({
      id: p.id,
      ...trim(usesPercent ? p : { ...p, percent: 0, locked: false }, createPerson(p.id)),
    })),
    items: bill.items.map((item) => ({ id: item.id, ...trim(item, createItem(item.id)) })),
  };
}

async function pump(input: Uint8Array<ArrayBuffer>, through: GenericTransformStream, limit: number) {
  const reader = new Blob([input]).stream().pipeThrough(through).getReader() as
    ReadableStreamDefaultReader<Uint8Array<ArrayBuffer>>;
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new Error("Payload too large");
    }
    chunks.push(value);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

/** Bill -> URL-safe text. Built on the platform's own deflate, so nothing extra is downloaded. */
export async function encodeBill(bill: Bill): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(compact(bill)));
  const packed = await pump(json, new CompressionStream("deflate-raw"), Infinity);
  let binary = "";
  for (const byte of packed) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** URL text -> bill, or null when it is cut off, tampered with or not a bill at all. */
export async function decodeBill(text: unknown): Promise<Bill | null> {
  if (typeof text !== "string" || !text || text.length > MAX_PAYLOAD) return null;
  try {
    const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    const packed = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const json = await pump(packed, new DecompressionStream("deflate-raw"), MAX_JSON);
    return sanitizeBill(JSON.parse(new TextDecoder().decode(json)));
  } catch {
    return null;
  }
}
