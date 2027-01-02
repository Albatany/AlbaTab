import { sanitizeBill } from "@/lib/bill/schema";
import type { Bill } from "@/lib/calculator/types";
import { restoreQris } from "@/lib/v2/qris";

export const STORAGE_KEY = "albatab:bill";
export const TTL_MS = 48 * 60 * 60 * 1000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type LoadResult =
  | { status: "ok"; bill: Bill }
  | { status: "empty" }
  | { status: "expired" }
  | { status: "corrupt" };

/** Private mode, blocked cookies and full quotas all throw; the calculator must keep working. */
function attempt<T>(run: () => T, fallback: T): T {
  try {
    return run();
  } catch {
    return fallback;
  }
}

/** Reads the saved bill and removes it when it is older than 48 hours or unreadable. */
export function loadBill(store: Store, now: number): LoadResult {
  const raw = attempt(() => store.getItem(STORAGE_KEY), null);
  if (raw === null) return { status: "empty" };

  const saved = attempt<unknown>(() => JSON.parse(raw), null) as {
    version?: unknown;
    lastActiveAt?: unknown;
    state?: unknown;
  } | null;
  const lastActiveAt = saved?.lastActiveAt;
  const bill = saved?.version === 1 ? restoreQris(sanitizeBill(saved.state), saved.state) : null;

  let status: "expired" | "corrupt" | null = null;
  if (!bill || typeof lastActiveAt !== "number" || !Number.isFinite(lastActiveAt)) status = "corrupt";
  else if (now - lastActiveAt > TTL_MS) status = "expired";

  if (status || !bill) {
    attempt(() => store.removeItem(STORAGE_KEY), undefined);
    return { status: status ?? "corrupt" };
  }
  return { status: "ok", bill };
}

/** Returns false when the browser refused to save. */
export function saveBill(store: Store, bill: Bill, now: number): boolean {
  return attempt(() => {
    store.setItem(STORAGE_KEY, JSON.stringify({ version: 1, lastActiveAt: now, state: bill }));
    return true;
  }, false);
}
