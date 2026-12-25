import { describe, expect, it } from "vitest";
import { sanitizeBill } from "@/lib/bill/schema";
import { computeBill } from "@/lib/calculator/compute";
import { getDict } from "@/lib/i18n";
import { whatsappText } from "./whatsapp";

const text = (raw: object, locale: "id" | "en" = "id", link?: string) => {
  const bill = sanitizeBill({ version: 1, ...raw })!;
  return whatsappText(bill, computeBill(bill), getDict(locale), link);
};

describe("WhatsApp summary", () => {
  it("prints an itemized evening with charges, transfers and payment info", () => {
    const summary = text(
      {
        title: "Kafe Senja",
        date: "2026-12-25",
        mode: "items",
        service: 500,
        tax: 1_000,
        settle: true,
        people: [
          { id: "p1", name: "Andi", paid: 248_325 },
          { id: "p2", name: "Budi" },
          { id: "p3", name: "Citra", paidBy: "p2" },
        ],
        items: [
          { id: "i1", name: "Nasi goreng", price: 45_000, shares: { p1: 1 } },
          { id: "i2", name: "Pizza", price: 120_000 },
          { id: "i3", name: "Kopi susu", price: 25_000, qty: 2, shares: { p2: 1, p3: 1 } },
        ],
        payment: { method: "BCA", number: "1234567890", holder: "Andi" },
      },
      "id",
      "https://albatab.vercel.app/s?d=abc",
    );
    expect(summary).toBe(`*Kafe Senja*
25 Desember 2026, 3 orang

Subtotal: Rp215.000
Service 5%: Rp10.750
Pajak 10%: Rp22.575
*Total: Rp248.325*
Cara bagi: Per Menu

*Bagian masing-masing*
Andi: *Rp98.175*
   Nasi goreng Rp45.000, Pizza Rp40.000, Pajak dan lain-lain Rp13.175
Budi (termasuk Citra): *Rp150.150*
   Budi Rp75.075: Pizza Rp40.000, Kopi susu Rp25.000, Pajak dan lain-lain Rp10.075
   Citra Rp75.075: Pizza Rp40.000, Kopi susu Rp25.000, Pajak dan lain-lain Rp10.075

*Transfer*
Budi transfer ke Andi *Rp150.150*

*Bayar ke*
BCA 1234567890
a.n. Andi

Struk lengkap: https://albatab.vercel.app/s?d=abc`);
  });

  it("stays short for a plain equal split", () => {
    expect(text({ amount: 100_000, people: [{ id: "p1" }, { id: "p2" }] })).toBe(`*Tagihan makan*
2 orang

*Total: Rp100.000*
Cara bagi: Bagi Rata

*Bagian masing-masing*
Orang 1: *Rp50.000*
Orang 2: *Rp50.000*`);
  });

  it("mentions treats, capped promos and the rounding difference", () => {
    const summary = text({
      mode: "treat",
      amount: 500_000,
      discount: { kind: "percent", value: 3_000, cap: 50_000 },
      rounding: { step: 1_000, dir: "up" },
      people: [{ id: "p1", name: "Budi", treatValue: 100_000 }, { id: "p2" }, { id: "p3" }, { id: "p4" }],
    });
    expect(summary).toContain("Diskon 30%, maks. Rp50.000: −Rp50.000");
    expect(summary).toContain("Budi (mentraktir Rp100.000): *Rp100.000*");
    expect(summary).toContain("Orang 2: *Rp117.000*");
    expect(summary).toContain("Selisih pembulatan: +Rp1.000");
  });

  it("shows the percentage or weight behind each share", () => {
    const people = [{ id: "p1", name: "Andi", percent: 6_000, weight: 150 }, { id: "p2", percent: 4_000 }];
    expect(text({ mode: "percent", amount: 100_000, people })).toContain("Andi (60%): *Rp60.000*");
    expect(text({ mode: "weight", amount: 100_000, people })).toContain("Andi (1,5x): *Rp60.000*");
    const paired = [people[0], { ...people[1], paidBy: "p1" }];
    expect(text({ mode: "percent", amount: 100_000, people: paired })).toContain(
      "Andi (termasuk Orang 2): *Rp100.000*\n   Andi (60%) Rp60.000\n   Orang 2 (40%) Rp40.000",
    );
  });

  it("says so when custom amounts do not match the bill", () => {
    const short = { mode: "custom", amount: 100_000, people: [{ id: "p1", fixed: 30_000 }, { id: "p2", fixed: 50_000 }] };
    expect(text(short)).toContain("Belum terbagi: Rp20.000");
    expect(text({ ...short, amount: 70_000 })).toContain("Kelebihan: Rp10.000");
  });

  it("does not let names break the formatting", () => {
    const summary = text({ amount: 10_000, title: "*Pesta*", people: [{ id: "p1", name: "_A~n`di*" }, { id: "p2" }] });
    expect(summary).toContain("*Pesta*\n");
    expect(summary).toContain("Andi: *Rp5.000*");
  });

  it("lists a discount after tax when the receipt does", () => {
    const summary = text({
      amount: 200_000,
      tax: 1_000,
      taxBase: "gross",
      discount: { kind: "amount", value: 20_000 },
      people: [{ id: "p1" }, { id: "p2" }],
    });
    expect(summary).toContain("Pajak 10%: Rp20.000\nDiskon: −Rp20.000\n*Total: Rp200.000*");
  });

  it("speaks English too", () => {
    const summary = text({ currency: "USD", amount: 10_000, tax: 950, people: [{ id: "p1" }, { id: "p2" }] }, "en");
    expect(summary).toContain("Tax 9.5%: $9.50");
    expect(summary).toContain("Person 1: *$54.75*");
  });
});
