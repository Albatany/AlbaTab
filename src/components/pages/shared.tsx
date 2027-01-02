import type { Metadata } from "next";
import Link from "next/link";
import { Pixel } from "@/components/brand/pixel";
import { Receipt } from "@/components/receipt/receipt";
import { Tilt } from "@/components/receipt/tilt";
import { Toaster } from "@/components/ui/toaster";
import u from "@/components/ui/ui.module.css";
import { Foil } from "@/components/v2/foil";
import { payableLines } from "@/lib/bill/summary";
import { computeBill } from "@/lib/calculator/compute";
import { formatMoney } from "@/lib/calculator/money";
import { getDict, localePath, type Locale } from "@/lib/i18n";
import { social } from "@/lib/seo/metadata";
import { decodeBill } from "@/lib/share/codec";
import { CopyNumber } from "./copy-number";
import { OpenBill } from "./open-bill";
import s from "./pages.module.css";

/** `payload` comes from the address or from the short link store. Both are untrusted. */
export async function Shared({ locale, payload }: { locale: Locale; payload: unknown }) {
  const t = getDict(locale);
  const bill = await decodeBill(payload);
  const fresh = (
    <Link className={u.btn} href={localePath(locale, "/")}>
      {t.shared.fresh}
    </Link>
  );

  if (!bill) {
    return (
      <div className={`shell ${s.message}`}>
        <Pixel name="broken" scale={6} />
        <h1>{t.shared.brokenTitle}</h1>
        <p>{t.shared.brokenBody}</p>
        <div className={s.links}>{fresh}</div>
      </div>
    );
  }

  const { number } = bill.payment;
  return (
    <div className={`shell ${s.shared}`}>
      <header className={s.intro}>
        <h1>{t.shared.title}</h1>
        <p>{t.shared.note}</p>
      </header>
      <div className={s.sharedReceipt}>
        <Tilt>
          <Receipt bill={bill} result={computeBill(bill)} t={t} />
          <Foil />
        </Tilt>
      </div>
      <div className={s.links}>
        {number && <CopyNumber number={number} locale={locale} />}
        <OpenBill
          bill={bill}
          locale={locale}
          label={t.shared.edit}
          loaded={t.shared.loaded}
          primary={!number}
        />
        {fresh}
      </div>
      <Toaster closeLabel={t.actions.dismiss} />
    </div>
  );
}

/** What a chat app shows for the link. It holds names and amounts, so search engines stay out. */
export async function sharedMetadata(locale: Locale, payload: unknown): Promise<Metadata> {
  const t = getDict(locale);
  const robots = { index: false, follow: false };
  const bill = await decodeBill(payload);
  if (!bill) {
    const copy = { title: t.shared.brokenTitle, description: t.shared.brokenBody };
    return { ...social(locale, copy), robots };
  }
  const result = computeBill(bill);
  const money = (amount: number) => formatMoney(amount, bill.currency);
  const total = t.shared.preview(money(result.grandTotal), t.people.count(bill.people.length));
  const people = payableLines(bill, result, t).map((line) => `${line.name} ${money(line.total)}`);
  const title = bill.title.trim() || t.shared.title;
  return { ...social(locale, { title, description: `${total}. ${people.join(", ")}` }), robots };
}
