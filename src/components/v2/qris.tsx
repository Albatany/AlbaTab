"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import u from "@/components/ui/ui.module.css";
import type { EditorProps } from "@/components/workspace/editor";
import { shrinkPicture } from "@/lib/v2/qris";
import s from "./qris.module.css";

/** Chooses the QRIS that is printed on the receipt image. */
export function QrisField({ bill, t, update }: Omit<EditorProps, "result">) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);
  const picture = bill.qrisDataUrl;

  async function choose(file: File | undefined) {
    if (!file) return;
    try {
      const qrisDataUrl = await shrinkPicture(file);
      update((b) => ({ ...b, qrisDataUrl }));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className={u.field}>
      <p className={u.label}>{t.qris.title}</p>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          void choose(event.currentTarget.files?.[0]);
          // The same file can be chosen again after it was removed.
          event.currentTarget.value = "";
        }}
      />
      <div className={s.choice}>
        {picture && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={picture} alt={t.qris.alt} className={s.thumb} />
        )}
        <button
          type="button"
          className={u.btn}
          aria-describedby={id}
          onClick={() => input.current!.click()}
        >
          <ImagePlus size={18} />
          {picture ? t.qris.change : t.qris.attach}
        </button>
        {picture && (
          <button
            type="button"
            className={u.icon}
            aria-label={t.qris.remove}
            onClick={() => update(({ qrisDataUrl, ...rest }) => (void qrisDataUrl, rest))}
          >
            <Trash2 size={20} />
          </button>
        )}
      </div>
      <p id={id} className={u.help}>
        {t.qris.help}
      </p>
      {failed && (
        <p role="alert" className={s.failed}>
          {t.qris.failed}
        </p>
      )}
    </div>
  );
}
