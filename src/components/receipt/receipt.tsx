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
import { GlidingBelang } from "@/components/brand/glide";
import { Pixel } from "@/components/brand/pixel";
import { Seal } from "@/components/brand/seal";
import { PaymentBox } from "@/components/v2/payment-box";
import { RollingCurrency } from "@/components/v2/rolling-currency";
import { SettledRow } from "@/components/v2/settled";
import s from "./receipt.module.css";

/**
 * The printed bill, shared by the server, the workspace and the PNG. Only its amounts and its stripes
 * move, and never on a fresh copy, so what goes into the PNG is final from the start.
 * `short` leaves out what each person ordered, `onSettle` lets people be stamped as settled.
 */
export function Receipt({
  bill,
  result,
  t,
  short,
  onSettle,
}: {
  bill: Bill;
  result: BillResult;
  t: Dict;
  short?: boolean;
  onSettle?: (id: string) => void;
}) {
  const money = (amount: number) => formatMoney(amount, bill.currency);
  const charges = chargeLines(bill, result, t);
  const date = formatDate(bill.date, t);
  const transfers = result.settlement?.transfers ?? [];
  const { method, number, holder } = bill.payment;
  const empty = result.grandTotal === 0;
  const progress = progressOf(bill, result);

  return (
    <article className={s.paper} aria-label={t.receipt.label}>
      <header className={s.head}>
        <Seal size="large" />
        <h2>{bill.title.trim() || t.receipt.untitled}</h2>
        <p>
          {[date, t.receipt.people(bill.people.length), t.mode.names[bill.mode]]
            .filter(Boolean)
            // A narrow receipt breaks the line after a comma, never inside "2 Januari 2027".
            .map((part) => part.replaceAll(" ", "\u00a0"))
            .join(", ")}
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
            <RollingCurrency>{money(result.grandTotal)}</RollingCurrency>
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
            {onSettle && !progress.done && progress.of > 0 && <p className={s.hint}>{t.settled.hint}</p>}
            <ul>
              {payableLines(bill, result, t).map((payable) => {
                const alone = payable.others.length === 0;
                const due = dueOf(result, payable.id) > 0;
                const note = alone
                  ? noteOf(bill, result, payable.members[0].index, t)
                  : t.receipt.paysFor(payable.others.map((id) => nameOf(bill, id, t)).join(", "));
                return (
                  <li key={payable.id}>
                    <SettledRow
                      className={s.row}
                      name={
                        <span>
                          <b>{payable.name}</b>
                          {note && <small>{note}</small>}
                        </span>
                      }
                      settled={due && Boolean(bill.settledByParticipantId?.[payable.id])}
                      stamp={t.settled.stamp}
                      onToggle={onSettle && due ? () => onSettle(payable.id) : undefined}
                    >
                      <b className={s.sum}>
                        <RollingCurrency>{money(payable.total)}</RollingCurrency>
                      </b>
                    </SettledRow>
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

          {(method || number || holder || bill.qrisDataUrl) && (
            <section className={s.block}>
              <h3>{t.receipt.payTo}</h3>
              <PaymentBox picture={bill.qrisDataUrl} t={t}>
                {(method || number || holder) && (
                  <p className={s.pay}>
                    {method && <span>{method}</span>}
                    {number && <b className={s.sum}>{number}</b>}
                    {holder && (
                      <span>
                        {t.payment.holderShort} {holder}
                      </span>
                    )}
                  </p>
                )}
              </PaymentBox>
            </section>
          )}
        </>
      )}

      <footer className={s.foot}>
        {progress.done > 0 && (
          <p className={s.progress}>
            {t.settled.progress(progress.done, progress.of, money(progress.left))}
          </p>
        )}
        <p>{t.receipt.thanks}</p>
        <p>© Albatany 2026</p>
      </footer>
    </article>
  );
}
