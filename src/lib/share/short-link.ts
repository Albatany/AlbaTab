import { cache } from "react";

/*
 * Optional short links (/s/[id]) on Upstash Redis or Vercel KV, over their shared REST API.
 * Without these variables sharing falls back to self-contained /s?d=... links.
 */
const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

export const shortLinksEnabled = Boolean(url && token);

const TTL_SECONDS = 172_800;
const MAX_LINKS = 30;
const WINDOW_SECONDS = 600;
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ";

async function redis<T>(...command: (string | number)[]): Promise<T> {
  const response = await fetch(url!, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error(`Redis answered ${response.status}`);
  return ((await response.json()) as { result: T }).result;
}

/** Counts per visitor in a 10 minute window so the endpoint cannot be used to fill the store. */
export async function withinRateLimit(visitor: string): Promise<boolean> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(visitor));
  const key = `albatab:rate:${Buffer.from(digest).toString("hex").slice(0, 24)}`;
  // The expiry comes first: a counter that was created without one would never reset.
  await redis("SET", key, 0, "EX", WINDOW_SECONDS, "NX");
  return (await redis<number>("INCR", key)) <= MAX_LINKS;
}

export async function createShortLink(payload: string): Promise<string> {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  const id = Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join("");
  await redis("SET", `albatab:s:${id}`, payload, "EX", TTL_SECONDS);
  return id;
}

/** Cached per request: the page and its metadata both need the bill. */
export const readShortLink = cache(async (id: string): Promise<string | null> => {
  if (!shortLinksEnabled || !/^[A-Za-z0-9]{10}$/.test(id)) return null;
  try {
    return await redis<string | null>("GET", `albatab:s:${id}`);
  } catch {
    return null;
  }
});
