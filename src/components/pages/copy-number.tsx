"use client";

import { Copy } from "lucide-react";
import { toast } from "@/components/ui/toaster";
import u from "@/components/ui/ui.module.css";
import { getDict, type Locale } from "@/lib/i18n";
import { copyText } from "@/lib/share/clipboard";

/** The next thing someone does with a receipt they received: pay it. */
export function CopyNumber({ number, locale }: { number: string; locale: Locale }) {
  const t = getDict(locale);
  return (
    <button
      type="button"
      className={u.btn}
      data-kind="primary"
      onClick={async () =>
        toast((await copyText(number)) ? t.payment.numberCopied : t.actions.copyFailed)
      }
    >
      <Copy size={18} />
      {t.payment.copyNumber}
    </button>
  );
}
