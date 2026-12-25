import type { Bill } from "@/lib/calculator/types";
import { localePath, type Locale } from "@/lib/i18n";
import { encodeBill, MAX_PAYLOAD } from "./codec";

export class LinkTooLong extends Error {}

/** A short link when the site has a store for them, otherwise one that carries the whole bill. */
export async function receiptLink(bill: Bill, locale: Locale, shortLinks: boolean): Promise<string> {
  const payload = await encodeBill(bill);
  if (payload.length > MAX_PAYLOAD) throw new LinkTooLong();
  const base = location.origin + localePath(locale, "/s");
  if (shortLinks) {
    try {
      const response = await fetch("/api/share", { method: "POST", body: payload });
      if (response.ok) return `${base}/${((await response.json()) as { id: string }).id}`;
    } catch {
      // Offline store or rate limit: the long link below always works.
    }
  }
  return `${base}?d=${payload}`;
}
