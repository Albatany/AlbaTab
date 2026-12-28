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
import { GlidingAmount, GlidingBelang } from "@/components/brand/glide";
import { Pixel } from "@/components/brand/pixel";
import { Seal } from "@/components/brand/seal";
import s from "./receipt.module.css";

/**
 * The printed bill, shared by the server, the workspace and the PNG. Only its total and its stripes
 * move, and never on a fresh copy, so what goes into the PNG is final from the start.
 * `short` leaves out what each person ordered.
 */
export function Receipt({
  bill,
  result,
  t,
  short,
}: {
  bill: Bill;
  result: BillResult;
  t: Dict;
  short?: boolean;
}) {
  const money = (amount: number) => formatMoney(amount, bill.currency);
  const charges = chargeLines(bill, result, t);
  const date = formatDate(bill.date, t);
  const transfers = result.settlement?.transfers ?? [];
  const { method, number, holder } = bill.payment;
  const empty = result.grandTotal === 0;

  return (
    <article className={s.paper} aria-label={t.receipt.label}>
      <header className={s.head}>
        <Seal size="large" />
        <h2>{bill.title.trim() || t.receipt.untitled}</h2>
        <p>
          {date && <span>{date}</span>}
          <span>{t.people.count(bill.people.length)}</span>
          <span>{t.mode.names[bill.mode]}</span>
        </p>
      </header>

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
        <div className={s.total}>
          <dt>{t.receipt.total}</dt>
          <dd>
            <GlidingAmount value={result.grandTotal} currency={bill.currency} />
          </dd>
        </div>
      </dl>

      {empty ? (
        <p className={s.empty}>
          <Pixel name="plate" scale={3} />
          {bill.mode === "items" ? t.receipt.emptyItems : t.receipt.empty}
        </p>
      ) : (
        <>
          <GlidingBelang shares={result.people.map((p) => p.share)} />

          <section className={s.block}>
            <h3>{t.receipt.each}</h3>
            <ul>
              {payableLines(bill, result, t).map((payable) => {
                const alone = payable.others.length === 0;
                const note = alone
                  ? noteOf(bill, result, payable.members[0].index, t)
                  : t.receipt.paysFor(payable.others.map((id) => nameOf(bill, id, t)).join(", "));
                return (
                  <li key={payable.id}>
                    <p className={s.row}>
                      <span>
                        <b>{payable.name}</b>
                        {note && <small>{note}</small>}
                      </span>
                      <b className={s.sum}>{money(payable.total)}</b>
                    </p>
                    {(short ? [] : payable.members).map((member) => {
                      const own = noteOf(bill, result, member.index, t);
                      return (
                        <ul key={member.id} className={s.lines}>
                          {!alone && (
                            <li className={s.member}>
                              <span>
                                {personName(member.person, t)}
                                {own && ` (${own})`}
                              </span>
                              <span className={s.sum}>{money(member.total)}</span>
                            </li>
                          )}
                          {itemsOf(bill, result, member.index, t).map((line) => (
                            <li key={line.id}>
                              <span>{line.label}</span>
                              <span className={s.sum}>{money(line.amount)}</span>
                            </li>
                          ))}
                        </ul>
                      );
                    })}
                  </li>
                );
              })}
            </ul>
          </section>

          {result.unassigned !== 0 && (
            <p className={s.warn}>
              <span>
                {result.unassigned > 0 ? t.receipt.unassignedShort : t.receipt.unassignedOver}
              </span>
              <span className={s.sum}>{money(Math.abs(result.unassigned))}</span>
            </p>
          )}

          {result.surplus !== 0 && (
            <div className={s.rounding}>
              <p className={s.row}>
                <span>{t.receipt.rounding}</span>
                <span className={s.sum}>
                  {result.surplus > 0 && "+"}
                  {money(result.surplus)}
                </span>
              </p>
              <p>{result.surplus > 0 ? t.receipt.roundingUp : t.receipt.roundingDown}</p>
            </div>
          )}

          {transfers.length > 0 && (
            <section className={s.block}>
              <h3>{t.receipt.transfer}</h3>
              <ul>
                {transfers.map(({ from, to, amount }) => (
                  <li key={from + to} className={s.row}>
                    <span>{t.receipt.transferLine(nameOf(bill, from, t), nameOf(bill, to, t))}</span>
                    <b className={s.sum}>{money(amount)}</b>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(method || number || holder) && (
            <section className={s.block}>
              <h3>{t.receipt.payTo}</h3>
              <p className={s.pay}>
                {method && <span>{method}</span>}
                {number && <b className={s.sum}>{number}</b>}
                {holder && (
                  <span>
                    {t.payment.holderShort} {holder}
                  </span>
                )}
              </p>
            </section>
          )}
        </>
      )}

      <footer className={s.foot}>
        <p>{t.receipt.thanks}</p>
        <p>© Albatany 2026</p>
      </footer>
    </article>
  );
}
