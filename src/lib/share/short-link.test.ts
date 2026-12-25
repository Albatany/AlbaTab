import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createBill } from "@/lib/bill/state";
import type { Bill } from "@/lib/calculator/types";
import { decodeBill, encodeBill } from "./codec";

const bill: Bill = { ...createBill(), title: "Makan malam", amount: 250_000 };

/** Stands in for the Redis REST API, which takes one command per request. */
let store: Map<string, string>;
let commands: (string | number)[][];
let down: boolean;

beforeEach(() => {
  store = new Map();
  commands = [];
  down = false;
  vi.resetModules();
  vi.stubEnv("KV_REST_API_URL", undefined);
  vi.stubEnv("KV_REST_API_TOKEN", undefined);
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.test");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    if (down) return new Response(null, { status: 500 });
    const command = JSON.parse(String(init.body)) as [string, string, ...(string | number)[]];
    commands.push(command);
    const [name, key, value] = command;
    if (name === "GET") return Response.json({ result: store.get(key) ?? null });
    if (name === "INCR") store.set(key, String(Number(store.get(key) ?? 0) + 1));
    else if (!command.includes("NX") || !store.has(key)) store.set(key, String(value));
    return Response.json({ result: name === "INCR" ? Number(store.get(key)) : "OK" });
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function share(body: string, visitor = "203.0.113.7") {
  const { POST } = await import("@/app/api/share/route");
  const headers = { "x-forwarded-for": `${visitor}, 10.0.0.1` };
  return POST(new Request("https://albatab.test/api/share", { method: "POST", body, headers }));
}

it("stores a receipt for 48 hours and reads it back", async () => {
  const response = await share(await encodeBill(bill));
  expect(response.status).toBe(201);
  const { id } = (await response.json()) as { id: string };
  expect(id).toMatch(/^[2-9A-HJ-NP-Za-km-z]{10}$/);
  expect(commands.at(-1)).toEqual(["SET", `albatab:s:${id}`, expect.any(String), "EX", 172_800]);

  const { readShortLink } = await import("./short-link");
  expect(await decodeBill(await readShortLink(id))).toEqual(bill);
});

it("answers 501 when no store is configured, so the client uses a long link", async () => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", undefined);
  expect((await share(await encodeBill(bill))).status).toBe(501);
  expect(commands).toEqual([]);
});

it("refuses anything that is not a bill before it reaches the store", async () => {
  for (const body of ["", "hello", "x".repeat(20_000), btoa('{"version":1}')]) {
    expect((await share(body)).status, body.slice(0, 20)).toBe(400);
  }
  expect(commands).toEqual([]);
});

it("allows 30 links per visitor in ten minutes", async () => {
  const payload = await encodeBill(bill);
  for (let i = 0; i < 30; i++) expect((await share(payload)).status).toBe(201);
  expect((await share(payload)).status).toBe(429);
  expect((await share(payload, "198.51.100.2")).status).toBe(201);

  const counter = commands.find(([, key]) => String(key).startsWith("albatab:rate:"));
  expect(counter).toEqual(["SET", expect.not.stringContaining("203.0.113.7"), 0, "EX", 600, "NX"]);
});

it("survives an outage and unknown ids", async () => {
  const { readShortLink } = await import("./short-link");
  expect(await readShortLink("abcdefghij")).toBeNull();
  const asked = commands.length;
  expect(await readShortLink("../secrets")).toBeNull();
  expect(commands).toHaveLength(asked);

  down = true;
  expect((await share(await encodeBill(bill))).status).toBe(503);
  expect(await readShortLink("abcdefghij")).toBeNull();
});
