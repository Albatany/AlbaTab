"use client";

import { ReceiptText } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import u from "@/components/ui/ui.module.css";
import type { EditorProps } from "@/components/workspace/editor";

const ImportDialog = dynamic(() => import("./import-dialog"), { ssr: false });

/** One button beside the dishes. What is behind it, the parser included, only loads when it is pressed. */
export function ImportReceipt({ bill, t, update }: Omit<EditorProps, "result">) {
  /** `null` until it is asked for. */
  const [open, setOpen] = useState<boolean | null>(null);
  return (
    <div>
      <button
        type="button"
        className={u.btn}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <ReceiptText size={18} />
        {t.import.title}
      </button>
      {open !== null && (
        <ImportDialog
          open={open}
          bill={bill}
          t={t}
          onClose={() => setOpen(false)}
          onImport={(add, dishes) => {
            setOpen(false);
            update(add, t.import.done(dishes));
          }}
        />
      )}
    </div>
  );
}
