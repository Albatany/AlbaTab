import { decodeBill } from "@/lib/share/codec";
import { createShortLink, shortLinksEnabled, withinRateLimit } from "@/lib/share/short-link";

const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** Stores a receipt for 48 hours and answers with its short id. The client falls back to `?d=`. */
export async function POST(request: Request) {
  if (!shortLinksEnabled) return refuse(501, "Short links are not configured");
  const payload = await request.text();
  if (!(await decodeBill(payload))) return refuse(400, "Not a bill");
  // Vercel sets this header itself, so a visitor cannot choose their own address.
  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  try {
    if (!(await withinRateLimit(visitor))) return refuse(429, "Too many links, try again later");
    return Response.json({ id: await createShortLink(payload) }, { status: 201 });
  } catch {
    return refuse(503, "The link store is unavailable");
  }
}
