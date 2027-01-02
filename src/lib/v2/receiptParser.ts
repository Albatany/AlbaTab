import { guessCategory } from "@/lib/bill/category";
import { clip, createBill, createItem, MAX_FEES, MAX_ITEMS, nextId, setMode } from "@/lib/bill/state";
import { computeBill } from "@/lib/calculator/compute";
import { CURRENCIES, FULL, MAX_AMOUNT, MAX_PRICE, MAX_QTY, mulDiv } from "@/lib/calculator/money";
import { TAX_BASES, type Bill, type CurrencyCode, type Fee } from "@/lib/calculator/types";

/*
 * Reads the text of a receipt: an order copied from GoFood, GrabFood or ShopeeFood, a WhatsApp chat,
 * the print of a till, or what the camera made of one. Nothing in here guesses silently: where a
 * line can mean two things, the sums printed on the receipt decide, and otherwise it is marked.
 */

export interface ReadItem {
  name: string;
  qty: number;
  /** For one piece, in minor units. */
  price: number;
  /** One price was printed for several pieces, and nothing proves that it is for all of them. */
  unsure?: boolean;
}

export interface ReadReceipt extends Pick<Bill, "service" | "tax" | "taxBase" | "discount"> {
  items: ReadItem[];
  fees: Omit<Fee, "id">[];
  /** What the receipt itself adds up to, or null when it does not say. */
  total: number | null;
}

/** Longer than any receipt, short enough to read again on every key. */
const MAX_TEXT = 20_000;
const MAX_LINE = 160;

/* Words */

type Kind =
  | "item" | "skip" | "subtotal" | "total" | "paid" | "service" | "tax"
  | "discount" | "promo" | "rounding" | "fee";

/** What a line is about, by how it starts. The first match counts. */
const KINDS: readonly (readonly [Kind, RegExp])[] = [
  ["skip", /^(?:tunai|cash|kembali(?:an)?|change|debit|kartu|card|visa|master|amex|qris|gopay|ovo|dana|shopeepay|linkaja|edc|bca|bni|bri|mandiri|transfer|uang|poin|points?|total\s(?:item|qty|quantity|produk|menu|pcs|barang|poin)s?)\b/],
  // Tills also print sums per kind of dish.
  ["skip", /^(?:food|beverages?|drinks?|makanan|minuman|others?)\s*-?¤?\d/],
  ["subtotal", /^(?:sub\s?-?\s?t[o0]ta[l1i]|total harga|jumlah harga|harga)\b/],
  ["discount", /^(?:total\s)?(?:diskon|discount|disc|dsc|potongan|pot)\b/],
  ["promo", /^(?:promo|voucher|kupon|coupon|cashback|hemat|anda hemat|subsidi|gratis)\b/],
  ["total", /^(?:[a-z-]+\s){0,2}t[o0]ta[l1i]\b|^(?:jumlah|amount due|balance due)\b/],
  ["paid", /^(?:you paid|paid|payment|pembayaran|dibayar|(?:anda|kamu) (?:mem)?bayar)\b/],
  ["service", /^(?:service|servis|serv|svc|s\/c|layanan|biaya (?:service|servis|layanan))\b/],
  ["tax", /^(?:p[b8]\s?-?\s?[1il]|pbjt|ppn|pajak|tax|vat|gst|government tax)\b/],
  ["rounding", /^(?:pembulatan|rounding|round|bulat)\b/],
  ["fee", /^(?:ongkir|ongkos|pengiriman|delivery|biaya|packaging|packing|kemasan|take\s?-?away|bungkus|parkir|parking|tips?|gratuity|materai|meterai|donasi|platform|handling|administrasi|admin|surcharge|corkage|cover charge)\b/],
];

/** Everything else a receipt is full of. */
const META = [
  /^(?:kasir|cashier|meja|table|no|nota|struk|receipt|invoice|bill|order|pesanan (?:#|no|dari|anda)|tanggal|tgl|date|jam|waktu|time|booking|pax|guests?|tamu|customer|pelanggan|member|telp?|tel|phone|hp|wa|whatsapp|fax|npwp|jl|jln|jalan|alamat|server|waiter|waitress|pelayan|antrian|queue|terima ?kasih|thank|selamat|wi-?fi|password|ig|instagram|follow|powered|dicetak|printed?|closed|opened|check|dine|shift|id|trx|transaksi|ref|kode|driver|pembeli|penerima)\b/,
  /https?:|www\.|\.(?:com|id|co)\b|@[a-z]/,
  /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b\d{1,2}:\d{2}\b/,
  /\b\d{1,2}\s?(?:jan|feb|mar|apr|mei|may|jun|jul|agu|aug|sep|okt|oct|nov|des|dec)[a-z]*\b/,
  /(?:\+62[-\s]?|\b0)\d{2,3}[-\s]?\d{3,4}[-\s]?\d{2,5}\b/,
];

/** How a dish was ordered, printed under its name. */
const DETAIL =
  /^(?:level|lv|less|no|tanpa|extra|ekstra|note|catatan|pedas|panas|dingin|hot|iced?|large|regular|medium|small|normal|sedang|besar|kecil|original|dada|paha|saus|sauce|topping|pilihan|add|tambah)\b/i;
/** A number behind one of these is part of the name: "Ayam Geprek Level 3". */
const NUMBERED = /^(?:level|lv|lvl|no|nomor|paket|size|ukuran|isi|tipe|type|varian|rasa)$/i;
const PIECES = /^(?:pcs?|porsi|pax|gelas|cup|btl|botol|bks|bungkus|pack|box|ea|buah|mangkok|piring)$/i;

/* One line */

/** Stands for the currency sign, so "Rp 38.500" and "Rp38.500" are the same. */
const SIGN = "¤";
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Writes the many ways of saying the same thing in one way. */
function tidy(line: string, signs: RegExp): string {
  return (
    line
      .slice(0, MAX_LINE)
      .normalize("NFKC")
      .replace(/\p{Cf}/gu, "")
      .replace(/[\u2010-\u2015\u2212]/g, "-")
      .replace(/[×✕✖]/g, "x")
      // "[19.42, 2/1/2027] Andi: " and "02/01/27 19.42 - Andi: " in front of a chat message
      .replace(
        /^\s*(?:\[(?=[^\]]*\d[.:]\d\d)[^\]]{8,30}\]|[\d/.-]{6,10},?\s[\d.:]{4,8}(?:\s?[ap]m)?\s-)\s?[^:]{1,60}:\s/i,
        "",
      )
      // What the camera makes of "@Rp", "10%", "x1" and a lone 1 in front of a dish
      .replace(/(^|\s)[G©®Q](?=\s?Rp\s?\.?\d)/g, "$1@")
      .replace(/(\d)\$[sS5]?(?=[\s)]|$)/g, "$1%")
      .replace(/\sx[lI](?=\s+(?:Rp\s?)?\d)/g, " x 1")
      .replace(/^\s*(?:[lI]{1,2}|il)\s+(?=\p{Lu})/u, "")
      .replace(/(\d)\s?\*\s?(?=\d)/g, "$1 x ")
      .replace(/[*_~`"“”|=]/g, " ")
      .replace(/(?:\.\s?){3,}|-{3,}/g, "  ")
      // Thousands the camera pulled apart: "38. 500"
      .replace(/(\d)\s?([.,])\s?(?=\d{3}(?!\d))/g, "$1$2")
      .replace(signs, SIGN)
      .replace(/-¤/g, "¤-")
      .replace(/¤?\(\s?¤?(\d{1,3}(?:[.,]\d{3})+|\d+[.,]\d{2})\s?\)/g, "¤-$1")
      .replace(/\((\d[\d.,]*)\s?%\)/g, "$1%")
      .replace(/(\d)[.,]-/g, "$1")
      .replace(/(\d)\s?(?:rb|ribu|k)(?![\p{L}\d])/giu, "$1k")
      .replace(/(\d)\s?(?:jt|juta)(?![\p{L}\d])/giu, "$1j")
      .replace(/(\d)\s+%/g, "$1%")
      .replace(/\(\s?x?\s?(\d{1,2})\s?x?\s?\)/gi, " x $1 ")
      .replace(/(\d)\s?x(?=[\s\d¤@]|$)/gi, "$1 x ")
      .replace(/^\s*(\d{1,3})x(?=\p{L})/iu, "$1 x ")
      .replace(/(^|\s)x\s?(?=\d)/gi, "$1x ")
      .replace(/@\s?(?=¤?\d)/g, " @ ")
      // The tax letter some tills print behind a price, and a list number in front of a dish
      .replace(/([.,]\d{3})\s?[A-Z]\s*$/, "$1")
      .replace(/^\s*\(?\d{1,2}[.)]\s+(?=\p{L})/u, "")
      .trim()
  );
}

type Token = { text: string; value: number } & (
  | { kind: "word" | "x" | "@" | "percent" | "count" }
  | { kind: "money"; styled: boolean }
);

const LOOKALIKES: Record<string, string> = { o: "0", q: "0", d: "0", i: "1", l: "1", s: "5", b: "8", z: "2" };

/** "3B.5OO" is 38.500 to anyone but a camera. */
const repair = (text: string) =>
  /^¤?-?[\doqdilsbz]{1,3}(?:[.,][\doqdilsbz]{3})+$/i.test(text) && /\d/.test(text)
    ? text.replace(/[a-z]/gi, (letter) => LOOKALIKES[letter.toLowerCase()])
    : text;

function tokenize(line: string, currency: CurrencyCode): Token[] {
  const { decimals } = CURRENCIES[currency];
  /** Bare numbers below this are never a price. */
  const floor = currency === "IDR" ? 500 : 100;

  const tokens = line.split(/\s+/).filter(Boolean).map((raw): Token => {
    const text = repair(raw.replace(/[:;,]+$/, "").replace(/^(¤?-?\d.*?)\.+$/, "$1"));
    const word: Token = { kind: "word", text: raw.replace(SIGN, ""), value: 0 };
    if (/^x$/i.test(text)) return { kind: "x", text, value: 0 };
    if (text === "@") return { kind: "@", text, value: 0 };

    const percent = /^-?(\d{1,3}(?:[.,]\d{1,3})?)%$/.exec(text);
    if (percent) {
      const value = Math.round(Number(percent[1].replace(",", ".")) * 100);
      return value <= FULL ? { kind: "percent", text, value } : word;
    }

    const match = /^(¤?)(-?)(\d[\d.,]*)([kj]?)$/.exec(text);
    if (!match || /^0\d/.test(match[3])) return word;
    const [, sign, minus, digits, suffix] = match;
    const plain = /^\d+$/.test(digits);
    if (plain && !sign && !minus && !suffix) {
      const value = Number(digits);
      if (value > 0 && value < 100) return { kind: "count", text, value };
      if (decimals || value < floor) return { ...word, value };
      return value <= MAX_AMOUNT ? { kind: "money", text, value, styled: false } : word;
    }

    // Groups of three are thousands, one or two digits at the end are cents.
    const grouped = /^\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?$/.test(digits);
    const cents = decimals === 3 && /^\d+[.,]\d{1,3}$/.test(digits) ? /[.,](\d{1,3})$/ : /[.,](\d{1,2})$/;
    if (!plain && !grouped && !cents.test(digits)) return word;
    if (!plain && !grouped && !decimals && !suffix && !/[.,]00$/.test(digits)) return word;
    const whole = digits.replace(cents, "").replace(/[.,]/g, "");
    const scale = { "": 1, k: 1_000, j: 1_000_000 }[suffix]! * 10 ** decimals;
    const value = Math.round(Number(`${whole}.${cents.exec(digits)?.[1] ?? 0}`) * scale);
    if (value > MAX_AMOUNT) return word;
    return { kind: "money", text, value: minus ? -value : value, styled: true };
  });

  // "Bintang 620 45.000": next to a written price, a bare number is part of the name.
  const styled = tokens.some((token) => token.kind === "money" && token.styled);
  return tokens.map((token, i) => {
    const bare = token.kind === "money" && !token.styled;
    const counted = [tokens[i - 1]?.kind, tokens[i + 1]?.kind].includes("x");
    if (token.kind === "word" && token.value && token.value <= MAX_QTY && counted) {
      return { ...token, kind: "count" };
    }
    return bare && styled ? { kind: "word", text: token.text, value: 0 } : token;
  });
}

interface Entry {
  kind: Kind;
  name: string;
  qty: number;
  /** The quantity was printed, not assumed. */
  counted: boolean;
  /** Of one piece, when the line says so, otherwise `sum` is for the whole line. */
  unit?: number;
  sum?: number;
  percent?: number;
}

const amountOf = ({ unit, sum, qty }: Entry) => (unit === undefined ? sum : unit * qty);

function cleanName(text: string): string {
  const name = text.replace(/^[\s\-+•·.,:;)]+|[\s\-:.,;@(]+$/g, "").replace(/\s+/g, " ");
  // Tills print in capitals, which would shout from the finished receipt.
  if (name.length < 4 || name !== name.toUpperCase()) return name;
  return name
    .toLowerCase()
    .replace(/(^|[\s(/&-])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase())
    .replace(/\b(?:bbq|x+l)\b/gi, (word) => word.toUpperCase());
}

/** The numbers at the end of a line: "2 x 22.000 44.000". */
function readNumbers(tail: Token[], given: number): Omit<Entry, "kind" | "name"> {
  const money = tail.filter((token) => token.kind === "money").map((token) => token.value);
  const count = given || (tail.find((token) => token.kind === "count")?.value ?? 0);
  const found = { qty: count || 1, counted: count > 0 };
  const [before, last] = [money.at(-2), money.at(-1)];
  if (last === undefined) return found;
  if (before !== undefined) {
    const pieces = last / before;
    const fits = before > 0 && Number.isInteger(pieces) && pieces > 0 && pieces <= MAX_QTY;
    if (fits && (!count || pieces === count)) return { qty: pieces, counted: true, unit: before };
    // A struck-out price, or a misread one: what was charged for the line counts.
    return { ...found, sum: last };
  }
  const shape = tail.map(({ kind }) => ({ count: "n", money: "m", x: "x", "@": "@" })[kind as "x"]).join("");
  return /@|nxm|mxn/.test(shape) ? { ...found, unit: last } : { ...found, sum: last };
}

/** "PB1 10% incl. 9.091" tells what was in the prices already. */
const INCLUDED = /\b(?:incl|included|inclusive|termasuk)\b/;

function readLine(raw: string, currency: CurrencyCode, signs: RegExp): Entry | null {
  const line = tidy(raw, signs);
  const lower = line.toLowerCase();
  if (!/\d|\p{L}{2}/u.test(line) || META.some((pattern) => pattern.test(lower))) return null;
  const tokens = tokenize(line, currency);

  let end = tokens.length;
  while (end > 0 && tokens[end - 1].kind !== "word") end -= 1;
  let start = 0;
  let given = 0;
  if (end > 0) {
    const [first, second, third] = tokens;
    if (first.kind === "count" && !/^up\b/i.test(second.text)) {
      given = first.value;
      start = second.kind === "x" ? 2 : 1;
    } else if (first.kind === "x" && second.kind === "count" && third) {
      given = second.value;
      start = 2;
    }
    if (given && PIECES.test(tokens[start].text) && start + 1 < end) start += 1;
  }

  const tail = tokens.slice(end);
  const named = tokens.slice(start, end).map((token) => token.text);
  // "2 Ayam Geprek Level 3 36.000": only one of the two numbers is how many.
  if (tail[0]?.kind === "count" && tail[1]?.kind !== "x" && tail[1]?.kind !== "@" && named.length) {
    if (given || NUMBERED.test(named.at(-1)!)) named.push(tail.shift()!.text);
  }
  const known = KINDS.find(([, pattern]) => pattern.test(lower))?.[0] ?? "item";
  const kind = known !== "total" && INCLUDED.test(lower) ? "skip" : known;
  const { decimals } = CURRENCIES[currency];
  // A bare small number is an amount too in "2 Pizza 12" abroad and in "Pembulatan 37".
  const small = named.length > 0 && tail.length === 1 && tail[0].kind === "count";
  const numbers =
    small && (decimals || kind === "rounding")
      ? { qty: given || 1, counted: given > 0, sum: tail[0].value * 10 ** decimals }
      : readNumbers(tail, given);
  const percent = tokens.find((token) => token.kind === "percent")?.value;
  return { kind, name: cleanName(named.join(" ")), percent, ...numbers };
}

/* The whole receipt */

/** Lines with their amounts. Apps and some tills put those on the next line. */
function readEntries(text: string, currency: CurrencyCode): Entry[] {
  const { symbol } = CURRENCIES[currency];
  const names = [...new Set([symbol, currency, "Rp", "IDR"])].map(escape).join("|");
  const signs = new RegExp(
    `(?<![\\p{L}\\d])(?:${names}|[A-Z]{0,2}\\$|R[ponh](?=\\.?\\s?\\d{1,3}[.,]\\d{3}))\\.?\\s*(?=-?\\d|\\()`,
    "giu",
  );
  const entries: Entry[] = [];
  /** A name whose amount has not come yet. */
  let open: Entry | null = null;
  /** "2x" on a line of its own, above the name. */
  let ahead = 0;

  const lines = text
    .slice(0, MAX_TEXT)
    // People put several things on one line of a chat: "es teh 5.000, kentang 18.000".
    .replace(/(\d(?: ?(?:k|rb|ribu))?)[,;] {1,3}(?=(?:\d{1,2} ?x? )?\p{L})/giu, "$1\n")
    .replace(/% {0,3}(?:[,;+&]|dan|and)? {1,3}(?=(?:service|servis|layanan|pajak|pb1|ppn|tax|vat|diskon|disc)\b)/gi, "%\n")
    .split(/\r?\n/);

  for (const raw of lines) {
    const entry = readLine(raw, currency, signs);
    if (!entry) continue;
    const amount = amountOf(entry);
    if (entry.name && ahead) {
      if (!entry.counted && entry.kind === "item") Object.assign(entry, { qty: ahead, counted: true });
      ahead = 0;
    }

    if (!entry.name) {
      const last = entries.at(-1);
      if (open) {
        if (entry.counted) Object.assign(open, { qty: entry.qty, counted: true });
        Object.assign(open, { unit: entry.unit, sum: entry.sum });
        if (amount !== undefined) {
          entries.push(open);
          open = null;
        }
      } else if (last && amountOf(last) === undefined) {
        // "PB1 10%" with what it came to below
        last.sum = amount;
      } else if (last?.kind === "item" && entry.unit) {
        // "Kopi 44.000" with "2 x 22.000" or only "@22.000" below
        const pieces = amountOf(last)! / entry.unit;
        const fits = entry.counted ? pieces === entry.qty : Number.isInteger(pieces) && pieces > 0;
        if (fits) Object.assign(last, { qty: pieces, counted: true, unit: entry.unit });
      } else if (amount === undefined && entry.counted) {
        // The price of one with "x2" below. "2x" belongs to what comes next.
        const below = /^\s*[x×]/i.test(raw) && last?.kind === "item" && !last.counted;
        if (below) Object.assign(last, { qty: entry.qty, counted: true, unit: amountOf(last) });
        else ahead = entry.qty;
      }
    } else if (amount !== undefined || (entry.kind !== "item" && entry.percent)) {
      entries.push(entry);
      open = null;
    } else {
      const detail = /^\s*[-+•·*(]/.test(raw) || DETAIL.test(entry.name) || (open?.counted && !entry.counted);
      if (!(open && entry.kind === "item" && detail)) open = entry;
    }
  }
  return entries;
}

export function parseReceipt(text: string, currency: CurrencyCode): ReadReceipt {
  const entries = readEntries(text, currency);
  const where = (kind: Kind) => entries.flatMap((entry, i) => (entry.kind === kind ? [i] : []));
  const printed = (i: number | undefined) => (i === undefined ? undefined : amountOf(entries[i]));
  const totals = where("total").length ? where("total") : where("paid").slice(0, 1);
  // "Total" first and "Grand Total" after the charges: the first one is the subtotal.
  const subtotalAt = where("subtotal")[0] ?? (totals.length > 1 ? totals[0] : undefined);
  const total = printed(totals.at(-1));
  const subtotal = printed(subtotalAt);
  /** From `sums` on, a name with an amount is a cost and no dish. After `end` it is neither. */
  const end = totals.at(-1) ?? entries.length;
  const sums = subtotalAt ?? end;

  const dishes: Entry[] = [];
  /** `named` are costs by their own word, the rest only stand where costs are printed. */
  const costs: (Omit<Fee, "id"> & { at: number; named: boolean })[] = [];
  const charges: Partial<Record<"service" | "tax", Entry & { at: number }>> = {};
  let off = 0;
  let percentOff = 0;
  entries.forEach((entry, at) => {
    const { kind, percent } = entry;
    const amount = amountOf(entry);
    const dish = kind === "item" || (kind === "promo" && at < sums);
    if ((kind === "service" || kind === "tax") && !charges[kind]) charges[kind] = { ...entry, at };
    else if (!amount) percentOff = kind === "discount" && percent ? percent : percentOff;
    else if (/total|skip|paid/.test(kind)) return;
    else if (kind === "discount" || kind === "promo" && !dish || amount < 0) {
      if (kind !== "rounding") off += Math.abs(amount);
    } else if (dish && at < sums) dishes.push(entry);
    else if (!dish || at < end) costs.push({ at, name: entry.name, amount, split: "equal", named: !dish });
  });
  const discount: Bill["discount"] = off
    ? { kind: "amount", value: Math.min(off, MAX_AMOUNT), cap: 0 }
    : { kind: "percent", value: percentOff, cap: 0 };

  /** One reading of everything a receipt leaves open, and how far it is from the printed sums. */
  function reading(taxBase: Bill["taxBase"], { each = false, charged = true, round = false }) {
    const items = dishes.slice(0, MAX_ITEMS).map(({ name, qty, unit, sum }): ReadItem => {
      // A price for all pieces can always be divided by them.
      const unsure = unit === undefined && qty > 1 && sum! % qty === 0;
      const price = Math.min(MAX_PRICE, unit ?? (unsure && !each ? sum! / qty : sum!));
      return { name: clip(name, 60), qty: Math.min(qty, MAX_QTY), price, ...(unsure && { unsure }) };
    });
    const sum = items.reduce((all, item) => all + item.price * item.qty, 0);
    const net = sum - Math.min(sum, off || mulDiv(sum, percentOff, FULL));
    const fees: Omit<(typeof costs)[number], "named">[] = costs.filter((cost) => charged || cost.named);
    let distance = 0;
    const compare = (amount: number, wanted: number | undefined) => {
      distance += wanted === undefined ? 0 : Math.abs(amount - wanted);
    };

    /** The printed percentage, or the one that explains the amount. Tills charge whole or half ones. */
    const rate = (kind: "service" | "tax", base: number) => {
      const entry = charges[kind];
      const amount = entry && amountOf(entry);
      if (!entry || !charged) return 0;
      if (entry.percent) {
        compare(mulDiv(base, entry.percent, FULL), amount);
        return entry.percent;
      }
      if (!amount || amount < 0) return 0;
      const guess = base > 0 ? Math.round((amount * FULL) / base / 50) * 50 : 0;
      const fits = guess > 0 && guess <= FULL;
      if (fits && (round || Math.abs(mulDiv(base, guess, FULL) - amount) <= 1)) {
        compare(mulDiv(base, guess, FULL), amount);
        return guess;
      }
      // Otherwise it stays what it was printed as: an amount.
      fees.push({ at: entry.at, name: entry.name, amount, split: kind === "tax" ? "proportional" : "equal" });
      return 0;
    };
    const service = rate("service", taxBase === "net" ? net : sum);
    const served = mulDiv(taxBase === "net" ? net : sum, service, FULL);
    const taxable = { net: net + served, listed: net + served, gross: sum + served, subtotal: sum };
    const tax = rate("tax", taxable[taxBase]);

    const receipt: ReadReceipt = {
      items,
      service,
      tax,
      taxBase,
      discount,
      fees: fees
        .sort((a, b) => a.at - b.at)
        .slice(0, MAX_FEES)
        .map(({ name, amount, split }) => ({ name: clip(name, 40), amount: Math.min(amount, MAX_PRICE), split })),
      total: total ?? null,
    };
    const result = computeBill(mergeReceipt({ ...createBill(), currency }, receipt));
    compare(result.grandTotal, total);
    compare(result.subtotal, subtotal);
    return { receipt, distance };
  }

  // The likeliest readings come first, so they win when several fit the sums equally well.
  const best = [false, true]
    .flatMap((each) => [true, false].map((charged) => ({ each, charged })))
    .flatMap((open) => [true, false].map((round) => ({ ...open, round })))
    .flatMap((open) => TAX_BASES.map((taxBase) => reading(taxBase, open)))
    .reduce((a, b) => (b.distance < a.distance ? b : a));
  // Further off than a till rounds, something is missing. Then the plainest reading is as good as any.
  if (best.distance > (CURRENCIES[currency].decimals ? 5 : 100)) return reading("net", {}).receipt;
  if (total === undefined && subtotal === undefined) return best.receipt;
  return {
    ...best.receipt,
    items: best.receipt.items.map(({ name, qty, price }) => ({ name, qty, price })),
  };
}

/** Adds a receipt to the bill. Charges it does not mention stay as they are. */
export function mergeReceipt(bill: Bill, receipt: Omit<ReadReceipt, "total">): Bill {
  const next = setMode(bill, "items");
  const items = next.items.filter((item) => item.name.trim() || item.price);
  for (const { name, qty, price } of receipt.items) {
    if (items.length >= MAX_ITEMS) break;
    items.push({ ...createItem(nextId("i", items)), name, qty, price, category: guessCategory(name) });
  }
  const fees = [...next.fees];
  for (const fee of receipt.fees.slice(0, MAX_FEES - fees.length)) {
    fees.push({ id: nextId("f", fees), ...fee });
  }
  return {
    ...next,
    items: items.length ? items : next.items,
    fees,
    service: receipt.service || next.service,
    tax: receipt.tax || next.tax,
    taxBase: receipt.tax ? receipt.taxBase : next.taxBase,
    discount: receipt.discount.value ? receipt.discount : next.discount,
  };
}
