import type { ReactNode } from "react";
import type { Dict } from "@/lib/i18n";
import s from "./payment-box.module.css";

/** How to pay, on the receipt. With a QRIS it gets a frame of its own, large enough to scan. */
export function PaymentBox({
  picture,
  t,
  children,
}: {
  picture: string | undefined;
  t: Dict;
  children: ReactNode;
}) {
  if (!picture) return children;
  return (
    <div className={s.box}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={picture} alt={t.qris.alt} className={s.code} />
      <p>{t.qris.scan}</p>
      {children}
    </div>
  );
}
