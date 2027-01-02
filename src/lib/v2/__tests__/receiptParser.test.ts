import { describe, expect, it } from "vitest";
import { createBill, MAX_ITEMS } from "@/lib/bill/state";
import { computeBill } from "@/lib/calculator/compute";
import type { CurrencyCode } from "@/lib/calculator/types";
import { mergeReceipt, parseReceipt } from "../receiptParser";

const read = (text: string, currency: CurrencyCode = "IDR") => parseReceipt(text, currency);
/** "2 x Kopi Susu Aren 22000", so a whole receipt fits in a few readable lines. */
const items = (text: string, currency?: CurrencyCode) =>
  read(text, currency).items.map((item) => `${item.qty} x ${item.name} ${item.price}`);
/** What the calculator makes of a receipt once it is imported. */
const totalOf = (text: string) =>
  computeBill(mergeReceipt(createBill(), read(text))).grandTotal;

describe("receipts as they come", () => {
  it("reads the examples from the specification", () => {
    const text = `2x Kopi Susu Aren 44.000
1 Nasi Goreng Spesial Rp38.500
PB1 10%
Service 5%
Diskon -15.000`;
    expect(items(text)).toEqual(["2 x Kopi Susu Aren 22000", "1 x Nasi Goreng Spesial 38500"]);
    expect(read(text)).toMatchObject({
      tax: 1_000,
      service: 500,
      discount: { kind: "amount", value: 15_000 },
    });
  });

  it("GoFood, where the amount follows on its own line", () => {
    const text = `GoFood
Kopi Kenangan, Kemang Raya
Pesanan #F-1234567890
2x Kopi Kenangan Mantan
Less sugar
Rp44.000
1x Roti Srikaya
Rp18.000
Total harga
Rp62.000
Biaya penanganan dan pengiriman
Rp15.000
Biaya layanan
Rp2.000
Diskon
-Rp20.000
Total pembayaran
Rp59.000
GoPay
Rp59.000`;
    expect(items(text)).toEqual(["2 x Kopi Kenangan Mantan 22000", "1 x Roti Srikaya 18000"]);
    const receipt = read(text);
    expect(receipt.fees).toEqual([
      { name: "Biaya penanganan dan pengiriman", amount: 15_000, split: "equal" },
      { name: "Biaya layanan", amount: 2_000, split: "equal" },
    ]);
    expect(receipt).toMatchObject({ discount: { value: 20_000 }, service: 0, tax: 0, total: 59_000 });
    expect(totalOf(text)).toBe(59_000);
  });

  it("GrabFood, with columns and extras under a dish", () => {
    const text = `GrabFood
Pesanan dari Ayam Geprek Bensu - Tebet
1x  Paket Geprek Komplit            35.000
    Level 3
    Es Teh Manis
2x  Es Jeruk                        24.000
Subtotal                            59.000
Ongkos Kirim                         9.000
Biaya Pemesanan                      4.000
Diskon Promo                       -15.000
TOTAL                               57.000`;
    expect(items(text)).toEqual(["1 x Paket Geprek Komplit 35000", "2 x Es Jeruk 12000"]);
    expect(read(text).fees.map((fee) => fee.name)).toEqual(["Ongkos Kirim", "Biaya Pemesanan"]);
    expect(totalOf(text)).toBe(57_000);
  });

  it("ShopeeFood, with the quantity below the price of one", () => {
    const text = `ShopeeFood
Nasi Goreng Spesial
Rp38.500
x1
Es Teh Manis
Rp5.000
x2
Subtotal Pesanan (3 menu)
Rp48.500
Biaya Pengiriman
Rp10.000
Voucher Diskon Ongkir
-Rp5.000
Biaya Layanan
Rp2.000
Total Pembayaran
Rp55.500`;
    expect(items(text)).toEqual(["1 x Nasi Goreng Spesial 38500", "2 x Es Teh Manis 5000"]);
    expect(totalOf(text)).toBe(55_500);
  });

  it("a WhatsApp chat, with short thousands", () => {
    const text = `[19.42, 2/1/2027] Andi: Nasi goreng kambing 45rb
[19.42, 2/1/2027] Andi: es teh 2 @5rb
[19.43, 2/1/2027] Budi: *Mie ayam* 25k
02/01/27 19.44 - Citra: kopi susu 18.000 x 2
02/01/27 19.45 - Citra: pajak 10%`;
    expect(items(text)).toEqual([
      "1 x Nasi goreng kambing 45000",
      "2 x es teh 5000",
      "1 x Mie ayam 25000",
      "2 x kopi susu 18000",
    ]);
    expect(read(text).tax).toBe(1_000);
  });

  it("a café receipt, to the last rupiah", () => {
    const text = `CAFE SENJA
Jl. Kemang Raya No. 12, Jakarta
Telp 021-7191234
02/01/2027 19:45      Kasir: Rina
Meja 5                Pax 3
--------------------------------
KOPI SUSU AREN
  2 x 22.000              44.000
NASI GORENG SPESIAL
  1 x 38.500              38.500
Kentang Goreng   1        25.000
--------------------------------
Subtotal                 107.500
Service 5%                 5.375
PB1 10%                   11.288
Pembulatan                    37
TOTAL                    124.200
Tunai                    150.000
Kembali                   25.800
Terima kasih, sampai jumpa!
Wifi: senja123`;
    expect(items(text)).toEqual([
      "2 x Kopi Susu Aren 22000",
      "1 x Nasi Goreng Spesial 38500",
      "1 x Kentang Goreng 25000",
    ]);
    expect(read(text)).toMatchObject({
      service: 500,
      tax: 1_000,
      taxBase: "net",
      fees: [{ name: "Pembulatan", amount: 37 }],
      total: 124_200,
    });
    expect(totalOf(text)).toBe(124_200);
  });

  it("an app that puts the quantity above the name, and ends with what was paid", () => {
    const text = `Booking ID: A-7XYZ123
1x
Nasi Ayam Hainan
Rp 45.000
2x
Teh Tarik
Rp 36.000
- Less Sugar
Subtotal
Rp 81.000
Delivery fee
Rp 12.000
Platform fee
Rp 3.000
Offer: NEWYEAR
-Rp 20.000
You Paid
Rp 76.000`;
    expect(items(text)).toEqual(["1 x Nasi Ayam Hainan 45000", "2 x Teh Tarik 18000"]);
    expect(read(text).total).toBe(76_000);
    expect(totalOf(text)).toBe(76_000);
  });

  it("a till with sums per kind of dish and its own word for the total", () => {
    const text = `2 Wagyu Rib Eye 200g   @289,000   578,000
1 Mashed Potato         28,000
3 Mineral Water 330ml  @15,000     45,000
Food                 606,000
Beverage              45,000
Discount 10%         -65,100
Service 7.5%          43,943
Tax 10%               62,984
Eat-In Total         692,827`;
    expect(items(text)).toHaveLength(3);
    expect(read(text)).toMatchObject({ service: 750, tax: 1_000, discount: { value: 65_100 }, fees: [] });
    expect(Math.abs(totalOf(text) - 692_827)).toBeLessThanOrEqual(1);
  });

  it("several dishes and charges on one line of a chat", () => {
    const text = `Sabtu, 2 Januari 2027
Budi ayam bakar + nasi 32.000
Citra es teh 5.000, kentang goreng 18k, 2 kerupuk 6.000
pajak 10% dan service 5%`;
    expect(items(text)).toEqual([
      "1 x Budi ayam bakar + nasi 32000",
      "1 x Citra es teh 5000",
      "1 x kentang goreng 18000",
      "2 x kerupuk 3000",
    ]);
    expect(read(text)).toMatchObject({ tax: 1_000, service: 500 });
  });

  it("a receipt from abroad", () => {
    const text = `2 Cheeseburger 24.00
Fries $4.50
Tax 8.25% 2.35
Tip 5.00
Total $35.85
Visa 35.85`;
    expect(items(text, "USD")).toEqual(["2 x Cheeseburger 1200", "1 x Fries 450"]);
    expect(read(text, "USD")).toMatchObject({ tax: 825, total: 3_585, fees: [{ name: "Tip", amount: 500 }] });
    expect(items("2 Ramen 1,960\nGyoza 480", "JPY")).toEqual(["2 x Ramen 980", "1 x Gyoza 480"]);
  });
});

describe("one line at a time", () => {
  it.each([
    ["Nasi Goreng 38500", "1 x Nasi Goreng 38500"],
    ["Nasi Goreng Rp 38.500,-", "1 x Nasi Goreng 38500"],
    ["Nasi Goreng Rp. 38.500,00", "1 x Nasi Goreng 38500"],
    ["Nasi Goreng 38,500.00", "1 x Nasi Goreng 38500"],
    ["Nasi Goreng IDR 38,500", "1 x Nasi Goreng 38500"],
    ["Nasi Goreng ......... 38.500", "1 x Nasi Goreng 38500"],
    ["Nasi Goreng - 38.500", "1 x Nasi Goreng 38500"],
    ["Nasi Goreng: 38,5rb", "1 x Nasi Goreng 38500"],
    ["Tumpeng 1,25 jt", "1 x Tumpeng 1250000"],
    ["- Nasi Goreng 38.500", "1 x Nasi Goreng 38500"],
    ["1. Nasi Goreng 38.500", "1 x Nasi Goreng 38500"],
    ["3 Es Teh 15.000", "3 x Es Teh 5000"],
    ["3x Es Teh 15.000", "3 x Es Teh 5000"],
    ["3 × Es Teh 15.000", "3 x Es Teh 5000"],
    ["x3 Es Teh 15.000", "3 x Es Teh 5000"],
    ["Es Teh x3 15.000", "3 x Es Teh 5000"],
    ["Es Teh 3 15.000", "3 x Es Teh 5000"],
    ["Es Teh 3 x 5.000", "3 x Es Teh 5000"],
    ["Es Teh 3x5.000 15.000", "3 x Es Teh 5000"],
    ["Es Teh 3 x 5.000 = 15.000", "3 x Es Teh 5000"],
    ["Es Teh 5.000 x 3", "3 x Es Teh 5000"],
    ["Es Teh 3 @5.000", "3 x Es Teh 5000"],
    ["3 Es Teh @Rp5.000 Rp15.000", "3 x Es Teh 5000"],
    ["Es Teh 5.000 3 15.000", "3 x Es Teh 5000"],
    ["Es Teh 3 5.000 15.000", "3 x Es Teh 5000"],
    ["Es Teh 5.000 15.000", "3 x Es Teh 5000"],
    ["3 porsi Es Teh 15.000", "3 x Es Teh 5000"],
    ["ES TEH MANIS 5.000", "1 x Es Teh Manis 5000"],
  ])("reads %j", (line, expected) => {
    expect(items(line)).toEqual([expected]);
  });

  it.each([
    ["Ayam Geprek Level 3 18.000", "1 x Ayam Geprek Level 3 18000"],
    ["2 Ayam Geprek Level 3 36.000", "2 x Ayam Geprek Level 3 18000"],
    ["Coca Cola 330ml 12.000", "1 x Coca Cola 330ml 12000"],
    ["Bintang 620 45.000", "1 x Bintang 620 45000"],
    ["7 Up 15.000", "1 x 7 Up 15000"],
    ["Paket Hemat A 25.000", "1 x Paket Hemat A 25000"],
    ["Kopi Susu (Ice) 20.000", "1 x Kopi Susu (Ice) 20000"],
    ["BBQ CHICKEN 60.000", "1 x BBQ Chicken 60000"],
    ["1/2 Ayam Bakar 45.000", "1 x 1/2 Ayam Bakar 45000"],
  ])("does not mistake part of a name for a number: %j", (line, expected) => {
    expect(items(line)).toEqual([expected]);
  });

  it("takes a price that cannot be divided as the price of one", () => {
    expect(items("3 Es Teh 10.000")).toEqual(["3 x Es Teh 10000"]);
  });

  it("marks a single price for several pieces as a guess", () => {
    const [guess, sure] = read("2x Kopi 44.000\nEs Teh 2 x 5.000").items;
    expect(guess.unsure).toBe(true);
    expect(sure.unsure).toBeFalsy();
  });

  it.each([
    "Jl. Sudirman Kav. 52-53",
    "Kasir: Rina",
    "Meja 12",
    "No. 000123",
    "Order 12345",
    "Pax: 4",
    "02/01/2027 19:45",
    "0812-3456-7890",
    "+62 812 3456 7890",
    "www.cafesenja.id",
    "@cafesenja",
    "Terima kasih",
    "================",
    "NPWP 01.234.567.8-901.000",
    "Total Item 5",
    "",
  ])("leaves out %j", (line) => {
    expect(items(`${line}\nNasi Goreng 38.500`)).toEqual(["1 x Nasi Goreng 38500"]);
  });

  it("repairs what a camera misreads", () => {
    expect(items("l Nasi Goreng 3B.5OO")).toEqual(["1 x Nasi Goreng 38500"]);
    expect(items("Nasi Goreng 38. 500")).toEqual(["1 x Nasi Goreng 38500"]);
    expect(items("Nasi Goreng Ro38.500 |")).toEqual(["1 x Nasi Goreng 38500"]);
    expect(read("Nasi 20.000\nPBl 10%").tax).toBe(1_000);
    expect(items("Es Kopi Nako XL Rp 50.000\nGRp 25.000")).toEqual(["2 x Es Kopi Nako XL 25000"]);
    expect(items("il Butter Croissant xl 32,000")).toEqual(["1 x Butter Croissant 32000"]);
  });
});

describe("taxes, service and discounts", () => {
  const two = "Nasi 60.000\nTeh 40.000\n";

  it.each([
    ["PB1 10%", { tax: 1_000 }],
    ["Pajak Restoran 10 %", { tax: 1_000 }],
    ["PPN 11%", { tax: 1_100 }],
    ["Service Charge 7,5%", { service: 750 }],
    ["Diskon 20%", { discount: { kind: "percent", value: 2_000, cap: 0 } }],
    ["Disc 20% -20.000", { discount: { kind: "amount", value: 20_000, cap: 0 } }],
    ["Potongan Rp15.000", { discount: { kind: "amount", value: 15_000, cap: 0 } }],
    ["Voucher (15.000)", { discount: { kind: "amount", value: 15_000, cap: 0 } }],
    ["Parkir 5.000", { fees: [{ name: "Parkir", amount: 5_000, split: "equal" }] }],
  ])("finds %j", (line, expected) => {
    expect(read(two + line)).toMatchObject(expected);
    expect(items(two + line)).toHaveLength(2);
  });

  it("works out a percentage from the amount alone", () => {
    const receipt = read(`${two}Subtotal 100.000\nService 5.000\nPajak 10.500\nTotal 115.500`);
    expect(receipt).toMatchObject({ service: 500, tax: 1_000, taxBase: "net", fees: [] });
  });

  it("keeps an amount that is no round percentage as a cost of its own", () => {
    const text = `${two}Subtotal 100.000\nPajak 10.137\nTotal 110.137`;
    expect(read(text).tax).toBe(0);
    expect(read(text).fees).toEqual([{ name: "Pajak", amount: 10_137, split: "proportional" }]);
    expect(totalOf(text)).toBe(110_137);
  });

  it.each([
    ["net", "Diskon -20.000\nService 5% 4.000\nPB1 10% 8.400\nTotal 92.400"],
    ["listed", "Diskon -20.000\nService 5% 5.000\nPB1 10% 8.500\nTotal 93.500"],
    ["gross", "Service 5% 5.000\nPB1 10% 10.500\nDiskon -20.000\nTotal 95.500"],
    ["subtotal", "Service 5% 5.000\nPB1 10% 10.000\nDiskon -20.000\nTotal 95.000"],
  ])("recognises the tax order %j from the printed total", (taxBase, charges) => {
    const text = `${two}Subtotal 100.000\n${charges}`;
    expect(read(text).taxBase).toBe(taxBase);
    expect(totalOf(text)).toBe(read(text).total);
  });

  it("works a percentage out again when the camera misread it", () => {
    const text = `Es Kopi 50.000\nRoti 50.000
Subtotal 100.000\nService Charge (55) 5.000\nPB1 (165) 10.500\nTotal 115.500`;
    expect(read(text)).toMatchObject({ service: 500, tax: 1_000, fees: [] });
    // One wrong digit in the tax itself, which the total gives away
    expect(totalOf(`${two}Total 100.000\nTax 105 10.090\nGrand Total 110.000`)).toBe(110_000);
  });

  it("does not charge a tax twice when the prices already include it", () => {
    const text = `${two}Total 100.000\nPB1 10% (termasuk) 9.091`;
    expect(totalOf(text)).toBe(100_000);
    expect(totalOf(`${two}Subtotal 100.000\nPBJI JO incl. 9.091\nTotal 100.000`)).toBe(100_000);
  });

  it("uses the subtotal to tell the price of one from the price of all", () => {
    const text = "2x Es Teh 5.000\n1x Nasi 20.000\nSubtotal 30.000";
    expect(items(text)).toEqual(["2 x Es Teh 5000", "1 x Nasi 20000"]);
    expect(items(text.replace("30.000", "25.000"))).toEqual(["2 x Es Teh 2500", "1 x Nasi 20000"]);
  });

  it("adds up several discounts and keeps unknown costs under the subtotal", () => {
    const receipt = read(`${two}Subtotal 100.000
Kemasan ramah lingkungan 1.500
Diskon Resto -10.000
Diskon Ongkir -5.000
Total 86.500`);
    expect(receipt.discount.value).toBe(15_000);
    expect(receipt.fees).toMatchObject([{ name: "Kemasan ramah lingkungan", amount: 1_500 }]);
  });
});

describe("odd input", () => {
  it.each(["", "   \n\n ", "halo semua, jadi makan di mana?", "%%%", "-", "x", "@", "Rp", "1 2 3"])(
    "finds nothing in %j",
    (text) => {
      expect(read(text).items).toEqual([]);
    },
  );

  it("stays within the limits of a bill", () => {
    const text = Array.from({ length: 400 }, (_, i) => `Menu nomor${i} 10.000`).join("\n");
    const bill = mergeReceipt(createBill(), read(text));
    expect(bill.items.length).toBe(MAX_ITEMS);
    expect(read(`${"a".repeat(5_000)} 10.000`).items[0]?.name.length ?? 0).toBeLessThanOrEqual(60);
    expect(read("Emas 999.999.999.999.999").items.every((item) => item.price <= 9_999_999_999)).toBe(true);
  });

  it("does not hang on hostile text", () => {
    const start = performance.now();
    for (const piece of ["1.", "x ", "9,", "( ", "- ", "Rp", "a1 ", "@ "]) read(piece.repeat(20_000));
    for (const start of ["1%", "5.000,", "Total"]) read(start + " ".repeat(20_000));
    expect(performance.now() - start).toBeLessThan(1_500);
  });
});

describe("adding it to the bill", () => {
  const receipt = read("Nasi 20.000\nEs Teh 5.000\nService 5%\nPB1 10%\nDiskon -5.000\nParkir 2.000");

  it("replaces the empty first row and sorts drinks from food", () => {
    const bill = mergeReceipt({ ...createBill(), mode: "items", items: [] }, receipt);
    expect(bill.items.map((item) => [item.id, item.name, item.category])).toEqual([
      ["i1", "Nasi", "food"],
      ["i2", "Es Teh", "drink"],
    ]);
    expect(bill).toMatchObject({ mode: "items", service: 500, tax: 1_000, discount: { value: 5_000 } });
    expect(bill.fees).toEqual([{ id: "f1", name: "Parkir", amount: 2_000, split: "equal" }]);
  });

  it("keeps what was already typed, and charges the receipt does not mention", () => {
    const before = mergeReceipt({ ...createBill(), service: 1_000 }, read("Sate 30.000"));
    expect(before.service).toBe(1_000);
    const after = mergeReceipt(before, read("Soto 25.000\nPB1 10%"));
    expect(after.items.map((item) => `${item.id} ${item.name}`)).toEqual(["i1 Sate", "i2 Soto"]);
    expect([after.service, after.tax]).toEqual([1_000, 1_000]);
  });
});

/** The same order printed the way different tills and apps do it. */
describe("any order, printed any way", () => {
  const dishes = ["Nasi Goreng", "Es Teh Manis", "Kopi Susu Aren", "Sate Ayam", "Roti Bakar Keju", "Soto Betawi"];
  const dot = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ".");
  const comma = (n: number) => dot(n).replaceAll(".", ",");
  const STYLES: Record<string, (qty: number, name: string, price: number) => string> = {
    app: (q, n, p) => `${q}x ${n}\nRp${dot(q * p)}`,
    columns: (q, n, p) => `${n.padEnd(24)}${q}  ${dot(p)}  ${dot(q * p)}`,
    till: (q, n, p) => `${n.toUpperCase()}\n  ${q} x ${comma(p)}   ${comma(q * p)}`,
    chat: (q, n, p) => `- ${n} ${q} @${p / 1_000}rb`,
    below: (q, n, p) => `${n}  ${dot(q * p)}\n   ${q} x ${dot(p)}`,
  };
  let seed = 7;
  const random = (n: number) => (seed = (seed * 48_271) % 2_147_483_647) % n;

  it.each(Object.keys(STYLES))("%s", (style) => {
    for (let round = 0; round < 200; round += 1) {
      const order = dishes
        .filter(() => random(3) > 0)
        .map((name) => ({ name, qty: 1 + random(4), price: 1_000 * (3 + random(90)) }));
      const text = order.map(({ qty, name, price }) => STYLES[style](qty, name, price)).join("\n");
      const sum = order.reduce((total, { qty, price }) => total + qty * price, 0);
      const found = read(`${text}\nSubtotal ${dot(sum)}`);
      expect(found.items.map(({ name, qty, price }) => ({ name, qty, price })), text).toEqual(order);
    }
  });
});
