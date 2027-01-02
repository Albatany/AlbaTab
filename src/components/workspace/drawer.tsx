import { X } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { GlidingBelang } from "@/components/brand/glide";
import { Dialog } from "@/components/ui/dialog";
import { Toaster } from "@/components/ui/toaster";
import u from "@/components/ui/ui.module.css";
import { PaperFeed } from "@/components/v2/paper";
import { RollingCurrency } from "@/components/v2/rolling-currency";
import type { Dict } from "@/lib/i18n";
import s from "./workspace.module.css";

/**
 * The total pinned to the bottom of small screens and the sheet that shows the receipt.
 * Whether it is open is only known here, so opening it does not render the editor again.
 */
export function ReceiptDrawer({
  t,
  shares,
  total,
  note,
  receipt,
  actions,
}: {
  t: Dict;
  shares: readonly number[];
  total: string;
  note: string;
  receipt: ReactNode;
  actions: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const toaster = <Toaster closeLabel={t.actions.dismiss} />;

  return (
    <>
      <div className={s.bar}>
        <GlidingBelang shares={shares} size="thin" />
        <div className={`shell ${s.barRow}`}>
          <p>
            <b className="figure" style={{ "--length": total.length } as CSSProperties}>
              <RollingCurrency>{total}</RollingCurrency>
            </b>
            <span>{note}</span>
          </p>
          <button
            type="button"
            className={u.btn}
            data-kind="primary"
            onClick={() => setOpen(true)}
          >
            {t.actions.view}
          </button>
        </div>
      </div>

      <Dialog open={open} onClose={close} label={t.receipt.label} className={s.drawer}>
        <button
          type="button"
          className={`${u.icon} ${s.close}`}
          aria-label={t.actions.close}
          onClick={close}
        >
          <X size={22} />
        </button>
        <PaperFeed>{receipt}</PaperFeed>
        <div className={s.drawerActions}>{actions}</div>
        {open && toaster}
      </Dialog>
      {!open && toaster}
    </>
  );
}
