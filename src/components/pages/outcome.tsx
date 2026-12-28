import { GlidingAmount, GlidingBelang } from "@/components/brand/glide";
import { chargeLines, noteOf, personName } from "@/lib/bill/summary";
import type { Bill, BillResult } from "@/lib/calculator/types";
import type { Dict } from "@/lib/i18n";
import s from "./pages.module.css";

/** What an example comes to: the total, the stripes and everyone's share. */
export function Outcome({
  bill,
  result,
  t,
  brief,
}: {
  bill: Bill;
  result: BillResult;
  t: Dict;
  /** Leaves out how the total was built up. */
  brief?: boolean;
}) {
  const charges = brief ? [] : chargeLines(bill, result, t);
  const money = (value: number) => <GlidingAmount value={value} currency={bill.currency} />;
  return (
    <>
      <dl className={s.sums}>
        {charges.length > 0 && (
          <div>
            <dt>{t.receipt.subtotal}</dt>
            <dd>{money(result.subtotal)}</dd>
          </div>
        )}
        {charges.map((line) => (
          <div key={line.id}>
            <dt>{line.label}</dt>
            <dd>{money(line.amount)}</dd>
          </div>
        ))}
        <div data-total="">
          <dt>{t.receipt.total}</dt>
          <dd>{money(result.grandTotal)}</dd>
        </div>
      </dl>
      {/* An empty bill keeps its stripes, so they only have to move once it fills up. */}
      <GlidingBelang shares={result.people.map((p) => (result.grandTotal ? p.share : 1))} />
      <dl className={s.sums}>
        {bill.people.map((person, i) => {
          const about = noteOf(bill, result, i, t);
          return (
            <div key={person.id}>
              <dt>
                {personName(person, t)}
                {about && <small> {about}</small>}
              </dt>
              <dd>{money(result.people[i].total)}</dd>
            </div>
          );
        })}
      </dl>
    </>
  );
}
