"use client";

import { ImageDown, Link2, MessageCircle } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Receipt } from "./receipt";
import { toast } from "@/components/ui/toaster";
import u from "@/components/ui/ui.module.css";
import { Ornament } from "@/components/v2/ornament";
import type { Bill, BillResult } from "@/lib/calculator/types";
import { getDict, type Locale } from "@/lib/i18n";
import { copyText } from "@/lib/share/clipboard";
import { imageName, MAX_HEIGHT, renderPng, saveImage } from "@/lib/share/image";
import { LinkTooLong, receiptLink } from "@/lib/share/link";
import { whatsappText } from "@/lib/share/whatsapp";
import { tap } from "@/lib/v2/haptics";
import s from "./actions.module.css";

/** wa.me carries the text in its address, so very long bills are only copied. */
const MAX_PREFILL = 6_000;

export function ReceiptActions({
  bill,
  result,
  locale,
  shortLinks,
}: {
  bill: Bill;
  result: BillResult;
  locale: Locale;
  shortLinks: boolean;
}) {
  const t = getDict(locale);
  const frame = useRef<HTMLDivElement>(null);
  const [drawing, setDrawing] = useState<"full" | "short" | null>(null);
  const empty = result.grandTotal === 0;

  async function whatsapp() {
    let text = "";
    const summary = async () => {
      const link = shortLinks
        ? await receiptLink(bill, locale, shortLinks).catch(() => undefined)
        : undefined;
      text = whatsappText(bill, result, t, link);
      return text;
    };
    const copied = await copyText(summary());
    if (copied) tap("copy");
    const prefill = encodeURIComponent(text);
    toast(
      copied ? t.actions.copied : t.actions.copyFailed,
      prefill.length < MAX_PREFILL
        ? { label: t.actions.openWhatsapp, href: `https://wa.me/?text=${prefill}` }
        : undefined,
    );
  }

  async function link() {
    try {
      const copied = await copyText(receiptLink(bill, locale, shortLinks));
      toast(copied ? t.actions.linkCopied : t.actions.copyFailed);
    } catch (error) {
      toast(error instanceof LinkTooLong ? t.actions.linkTooLong : t.actions.copyFailed);
    }
  }

  async function image() {
    flushSync(() => setDrawing("full"));
    const short = frame.current!.offsetHeight > MAX_HEIGHT;
    if (short) flushSync(() => setDrawing("short"));
    try {
      const outcome = await saveImage(await renderPng(frame.current!), imageName(bill));
      if (short) toast(t.actions.imageShort);
      else if (outcome === "downloaded") toast(t.actions.imageSaved);
    } catch {
      toast(t.actions.imageFailed);
    }
    setDrawing(null);
  }

  return (
    <div className={s.actions}>
      <button type="button" className={u.btn} data-kind="primary" disabled={empty} onClick={whatsapp}>
        <MessageCircle size={18} />
        {t.actions.whatsapp}
      </button>
      <button type="button" className={u.btn} disabled={empty || drawing !== null} onClick={image}>
        {drawing ? <Ornament size={18} waiting /> : <ImageDown size={18} />}
        {drawing ? t.actions.working : t.actions.image}
      </button>
      <button type="button" className={u.btn} disabled={empty} onClick={link}>
        <Link2 size={18} />
        {t.actions.link}
      </button>
      {drawing && (
        <div className={s.offscreen} aria-hidden="true">
          <div ref={frame} className={s.frame} data-theme="dark">
            <Receipt bill={bill} result={result} t={t} short={drawing === "short"} />
          </div>
        </div>
      )}
    </div>
  );
}
