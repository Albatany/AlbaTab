import {
  chargeLines,
  formatDate,
  itemsOf,
  nameOf,
  noteOf,
  payableLines,
  personName,
} from "@/lib/bill/summary";
import { formatMoney } from "@/lib/calculator/money";
import type { Bill, BillResult } from "@/lib/calculator/types";
import type { Dict } from "@/lib/i18n";
import { dueOf, progressOf } from "@/lib/v2/settled";

/** WhatsApp turns these characters into formatting, and broken emoji halves crash URL encoding. */
const plain = (text: string) => text.replace(/[*_~`\p{Cs}]/gu, "").trim();
const bold = (text: string) => `*${plain(text)}*`;

/** The summary people paste into the group chat. */
export function whatsappText(bill: Bill, result: BillResult, t: Dict, link?: string): string {
  const money = (amount: number) => formatMoney(amount, bill.currency);
  const blocks: string[][] = [];

  const date = formatDate(bill.date, t);
  const people = t.people.count(bill.people.length);
  blocks.push([bold(bill.title || t.receipt.untitled), date ? `${date}, ${people}` : people]);

  const charges = chargeLines(bill, result, t);
  blocks.push([
    ...(charges.length ? [`${t.receipt.subtotal}: ${money(result.subtotal)}`] : []),
    ...charges.map((line) => `${plain(line.label)}: ${money(line.amount)}`),
    bold(`${t.receipt.total}: ${money(result.grandTotal)}`),
    `${t.mode.label}: ${t.mode.names[bill.mode]}`,
  ]);

  const shares = [bold(t.receipt.each)];
  const progress = progressOf(bill, result);
  const mark = (id: string) =>
    progress.done && dueOf(result, id) ? (bill.settledByParticipantId?.[id] ? "✅ " : "⏳ ") : "";
  for (const payable of payableLines(bill, result, t)) {
    const others = payable.others.map((id) => plain(nameOf(bill, id, t))).join(", ");
    const note = others ? t.receipt.paysFor(others) : noteOf(bill, result, payable.members[0].index, t);
    shares.push(
      `${mark(payable.id)}${plain(payable.name)}${note && ` (${note})`}: ${bold(money(payable.total))}`,
    );
    for (const member of payable.members) {
      const details = itemsOf(bill, result, member.index, t)
        .map((line) => `${plain(line.label)} ${money(line.amount)}`)
        .join(", ");
      if (others) {
        const own = noteOf(bill, result, member.index, t);
        const name = `${plain(personName(member.person, t))}${own && ` (${own})`}`;
        shares.push(`   ${name} ${money(member.total)}${details && `: ${details}`}`);
      } else if (details) shares.push(`   ${details}`);
    }
  }
  if (result.unassigned) {
    const label = result.unassigned > 0 ? t.receipt.unassignedShort : t.receipt.unassignedOver;
    shares.push(`${label}: ${money(Math.abs(result.unassigned))}`);
  }
  if (result.surplus) {
    const sign = result.surplus > 0 ? "+" : "";
    shares.push(`${t.receipt.rounding}: ${sign}${money(result.surplus)}`);
  }
  blocks.push(shares);
  if (progress.done) blocks.push([t.settled.progress(progress.done, progress.of, money(progress.left))]);

  if (result.settlement?.transfers.length) {
    blocks.push([
      bold(t.receipt.transfer),
      ...result.settlement.transfers.map(
        ({ from, to, amount }) =>
          `${plain(t.receipt.transferLine(nameOf(bill, from, t), nameOf(bill, to, t)))} ${bold(money(amount))}`,
      ),
    ]);
  }

  const { method, number, holder } = bill.payment;
  if (method || number || holder) {
    blocks.push([
      bold(t.receipt.payTo),
      [plain(method), plain(number)].filter(Boolean).join(" "),
      holder ? `${t.payment.holderShort} ${plain(holder)}` : "",
    ]);
  }

  if (link) blocks.push([`${t.actions.full}: ${link}`]);
  return blocks.map((lines) => lines.filter(Boolean).join("\n")).join("\n\n");
}
