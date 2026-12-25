import { formatHundredths, formatMoney } from "@/lib/calculator/money";
import type { Bill, BillResult, Person } from "@/lib/calculator/types";
import type { Dict } from "@/lib/i18n";

/* What a receipt says, shared by the on-screen card, the PNG and the WhatsApp text. */

export const personName = (person: Pick<Person, "id" | "name">, t: Dict) =>
  person.name.trim() || t.people.fallback(person.id.slice(1));

export function nameOf(bill: Bill, id: string, t: Dict): string {
  const person = bill.people.find((p) => p.id === id);
  return person ? personName(person, t) : "";
}

export const formatPercent = (basisPoints: number, t: Dict) =>
  `${formatHundredths(basisPoints, t.decimalComma)}%`;

/** "2026-12-25" -> "25 Desember 2026". Avoids Intl so server and browser print the same text. */
export function formatDate(iso: string, t: Dict): string {
  const [year, month, day] = iso.split("-").map(Number);
  return t.months[month - 1] ? `${day} ${t.months[month - 1]} ${year}` : "";
}

export interface Line {
  id: string;
  label: string;
  amount: number;
}

/** Everything between the subtotal and the total, skipping what does not apply. */
export function chargeLines(bill: Bill, result: BillResult, t: Dict): Line[] {
  const { discount, service, tax, fees } = bill;
  const lines: Line[] = [];
  if (result.discount > 0) {
    const cap = discount.cap ? `, ${t.receipt.capped(formatMoney(discount.cap, bill.currency))}` : "";
    const detail = discount.kind === "percent" ? ` ${formatPercent(discount.value, t)}${cap}` : "";
    lines.push({ id: "discount", label: t.receipt.discount + detail, amount: -result.discount });
  }
  if (service > 0) {
    const label = `${t.receipt.service} ${formatPercent(service, t)}`;
    lines.push({ id: "service", label, amount: result.service });
  }
  if (tax > 0) {
    lines.push({ id: "tax", label: `${t.receipt.tax} ${formatPercent(tax, t)}`, amount: result.tax });
  }
  for (const fee of fees) {
    if (fee.amount > 0) {
      lines.push({ id: fee.id, label: fee.name.trim() || t.receipt.fee, amount: fee.amount });
    }
  }
  // An unusual tax order changes where the discount is taken off, so list it where it happens.
  const discountLast = bill.taxBase === "gross" || bill.taxBase === "subtotal";
  if (discountLast && lines[0]?.id === "discount") {
    lines.splice(lines.filter((l) => l.id === "service" || l.id === "tax").length, 0, lines.shift()!);
  }
  return lines;
}

/** One line per payer, with the people they pay for. */
export function payableLines(bill: Bill, result: BillResult, t: Dict) {
  return result.payables.map((payable) => {
    const others = payable.members.filter((id) => id !== payable.id);
    const members = [payable.id, ...others].map((id) => {
      const index = bill.people.findIndex((p) => p.id === id);
      return { person: bill.people[index], index, ...result.people[index] };
    });
    return { ...payable, name: nameOf(bill, payable.id, t), others, members };
  });
}

/** What one person had in "items" mode. The lines add up to that person's total. */
export function itemsOf(bill: Bill, result: BillResult, personIndex: number, t: Dict): Line[] {
  const lines = result.items.flatMap((line, i) => {
    const amount = line.shares[personIndex];
    if (!amount) return [];
    return [{ id: line.id, label: bill.items[i].name.trim() || t.items.unnamed(i + 1), amount }];
  });
  const { total, base } = result.people[personIndex];
  if (lines.length && total !== base) {
    const label = result.tax ? t.receipt.taxExtras : t.receipt.extras;
    lines.push({ id: "extras", label, amount: total - base });
  }
  return lines;
}

/** The few words that explain someone's share: "40%", "2x", "mentraktir Rp300.000". */
export function noteOf(bill: Bill, result: BillResult, personIndex: number, t: Dict): string {
  const person = bill.people[personIndex];
  const { covered, share } = result.people[personIndex];
  if (bill.mode === "equal" && person.excluded) return t.receipt.excluded;
  if (bill.mode === "percent") return formatPercent(share, t);
  if (bill.mode === "weight") return `${formatHundredths(person.weight, t.decimalComma)}x`;
  return covered ? t.receipt.covered(formatMoney(covered, bill.currency)) : "";
}
