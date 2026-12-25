"use client";

import { ConciergeBell, RotateCcw } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { inOneStep } from "@/components/chrome/one-step";
import { ReceiptActions } from "@/components/receipt/actions";
import { Receipt } from "@/components/receipt/receipt";
import { Tilt } from "@/components/receipt/tilt";
import { ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import u from "@/components/ui/ui.module.css";
import { currencyLabel } from "@/content/currencies";
import { createBill, isPristine, treatAll } from "@/lib/bill/state";
import { nameOf } from "@/lib/bill/summary";
import { computeBill } from "@/lib/calculator/compute";
import { formatMoney } from "@/lib/calculator/money";
import { getDict, type Locale } from "@/lib/i18n";
import { ChargesEditor, chargesSummary, Fold } from "./charges";
import { DetailsEditor } from "./details";
import { ReceiptDrawer } from "./drawer";
import type { EditorProps, Update } from "./editor";
import { ModeEditor } from "./mode-editor";
import { ModePicker } from "./mode-picker";
import { PeopleEditor } from "./people";
import { GroupEditor, PaymentEditor, SettleEditor } from "./settle";
import { clearNotice, offerUndo, openBill, updateBill, useWorkspace } from "./store";
import s from "./workspace.module.css";

const Cloche = dynamic(() => import("@/components/cloche/cloche"), { ssr: false });

export function Workspace({
  locale,
  shortLinks,
  children,
}: {
  locale: Locale;
  shortLinks: boolean;
  /** The page heading. It stays a server component. */
  children: ReactNode;
}) {
  const t = getDict(locale);
  const { bill, saveFailed, notice } = useWorkspace();
  const [resetting, setResetting] = useState(false);
  const [cloche, setCloche] = useState(false);
  const side = useRef<HTMLDivElement>(null);
  const result = computeBill(bill);
  const total = formatMoney(result.grandTotal, bill.currency);

  const update: Update = (change, removed) => {
    if (removed) offerUndo(change, removed, t.actions.undo);
    else updateBill(change);
  };
  const editor: EditorProps = { bill, result, t, update };

  useEffect(() => {
    // The saved bill is on screen now, see the script in the document head.
    inOneStep((page) => delete page.saved);
  }, []);

  useEffect(() => {
    if (!notice) return;
    toast(t.save[notice]);
    clearNotice();
  }, [notice, t]);

  useEffect(() => {
    // Lets a receipt taller than the window scroll to its end before it sticks.
    const node = side.current!;
    const observer = new ResizeObserver(() =>
      node.style.setProperty("--h", `${node.offsetHeight}px`),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const shares = result.people.map((p) => p.total).filter((total) => total > 0);
  const perPerson =
    shares.length > 1 && new Set(shares).size === 1 ? formatMoney(shares[0], bill.currency) : "";
  const receipt = (
    <Tilt>
      <Receipt bill={bill} result={result} t={t} />
    </Tilt>
  );
  const actions = (
    <ReceiptActions bill={bill} result={result} locale={locale} shortLinks={shortLinks} />
  );
  const grouped = bill.people.filter((p) => p.paidBy).length;
  const payment = [bill.payment.method, bill.payment.number].filter(Boolean).join(" ");
  const money = (amount: number) => formatMoney(Math.abs(amount), bill.currency);
  const { delta = 0, transfers = [], paid = 0 } = result.settlement ?? {};
  let settled = t.settle.off;
  if (transfers.length) settled = t.settle.transfers(transfers.length);
  else if (paid && delta) settled = (delta > 0 ? t.settle.short : t.settle.over)(money(delta));

  return (
    <>
      <div className={`shell ${s.layout}`} data-workspace="">
        <div className={s.editor}>
          {children}

          <section className={s.section}>
            <h2>{t.people.title}</h2>
            <PeopleEditor {...editor} />
          </section>

          <section className={s.section}>
            <h2>{t.mode.title}</h2>
            <ModePicker {...editor} locale={locale} />
            <ModeEditor {...editor} />
          </section>

          <Fold
            title={t.charges.title}
            value={chargesSummary(editor)}
            startOpen={bill.mode === "items"}
          >
            <ChargesEditor {...editor} />
          </Fold>
          <Fold title={t.settle.title} value={settled}>
            <SettleEditor {...editor} />
          </Fold>
          <Fold
            title={t.group.title}
            value={grouped ? t.group.count(grouped) : t.group.off}
          >
            <GroupEditor {...editor} />
          </Fold>
          <Fold title={t.payment.title} value={payment || t.payment.off}>
            <PaymentEditor {...editor} />
          </Fold>
          <Fold title={t.details.title} value={bill.title.trim() || currencyLabel(bill.currency, t)}>
            <DetailsEditor {...editor} />
          </Fold>

          <div className={s.foot}>
            <p>{t.cloche.teaser}</p>
            <button type="button" className={u.btn} onClick={() => setCloche(true)}>
              <ConciergeBell size={18} />
              {t.cloche.open}
            </button>
          </div>

          <div className={s.foot}>
            <p data-off={saveFailed || undefined}>
              {saveFailed ? t.save.failed : `${t.save.saved}. ${t.save.ttl}`}
            </p>
            <button
              type="button"
              className={u.btn}
              disabled={isPristine(bill)}
              onClick={() => setResetting(true)}
            >
              <RotateCcw size={18} />
              {t.save.reset}
            </button>
          </div>
        </div>

        <aside className={s.side} aria-label={t.receipt.label}>
          <div ref={side} className={s.sticky}>
            {receipt}
            {actions}
          </div>
        </aside>
      </div>

      <ReceiptDrawer
        t={t}
        shares={result.people.map((p) => p.share)}
        total={total}
        note={perPerson ? `${perPerson} ${t.actions.perPerson}` : t.receipt.total}
        receipt={receipt}
        actions={actions}
      />

      <ConfirmDialog
        open={resetting}
        title={t.save.resetTitle}
        body={t.save.resetBody}
        yes={t.save.resetYes}
        no={t.save.cancel}
        danger
        onYes={() => openBill(createBill())}
        onClose={() => setResetting(false)}
      />

      {cloche && (
        <Cloche
          bill={bill}
          t={t}
          onClose={() => setCloche(false)}
          onApply={(id) => {
            update((b) => treatAll(b, id));
            toast(t.cloche.applied(nameOf(bill, id, t)));
          }}
        />
      )}

      <LiveTotal text={result.grandTotal ? t.actions.live(total, perPerson) : ""} />
    </>
  );
}

/** Reads the total out once typing pauses instead of on every digit. */
function LiveTotal({ text }: { text: string }) {
  const [spoken, setSpoken] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSpoken(text), 900);
    return () => clearTimeout(timer);
  }, [text]);
  return (
    <p className="sr-only" aria-live="polite">
      {spoken}
    </p>
  );
}
