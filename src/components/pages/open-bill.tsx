"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import u from "@/components/ui/ui.module.css";
import { hasEdits, openBill } from "@/components/workspace/store";
import type { Bill } from "@/lib/calculator/types";
import { getDict, localePath, type Locale } from "@/lib/i18n";

/** Takes a bill to the calculator, asking first when that would replace someone's own work. */
export function OpenBill({
  bill,
  locale,
  label,
  loaded,
  primary,
}: {
  bill: Bill;
  locale: Locale;
  label: string;
  /** Shown once the calculator is open. */
  loaded: string;
  primary?: boolean;
}) {
  const t = getDict(locale);
  const router = useRouter();
  const [asking, setAsking] = useState(false);

  function open() {
    openBill(bill);
    toast(loaded);
    router.push(localePath(locale, "/"));
  }

  return (
    <>
      <button
        type="button"
        className={u.btn}
        data-kind={primary ? "primary" : undefined}
        onClick={() => (hasEdits() ? setAsking(true) : open())}
      >
        {label}
      </button>
      <ConfirmDialog
        open={asking}
        title={t.load.title}
        body={t.load.body}
        yes={t.load.yes}
        no={t.save.cancel}
        onYes={open}
        onClose={() => setAsking(false)}
      />
    </>
  );
}
