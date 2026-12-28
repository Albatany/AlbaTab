import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { Pixel } from "@/components/brand/pixel";
import { Root } from "@/components/chrome/root";
import s from "@/components/pages/pages.module.css";
import u from "@/components/ui/ui.module.css";
import { getDict, localePath, type Locale } from "@/lib/i18n";
import { siteMetadata, viewport as shared } from "@/lib/seo/metadata";

export const metadata: Metadata = { ...siteMetadata, title: getDict("id").missing.title };
export const viewport = shared;

/** One page for every unknown address, so it speaks both languages. */
export default function NotFound() {
  return (
    <Root locale="id">
      <div className={`shell ${s.message}`}>
        <Pixel name="broken" scale={6} />
        <Message locale="id" heading="h1" />
        <Message locale="en" heading="h2" />
      </div>
    </Root>
  );
}

function Message({ locale, heading: Heading }: { locale: Locale; heading: "h1" | "h2" }) {
  const { missing } = getDict(locale);
  return (
    <section lang={locale}>
      <Heading>{missing.title}</Heading>
      <p>{missing.body}</p>
      <div className={s.links}>
        <Link className={u.btn} href={localePath(locale, "/")}>
          {missing.calculator}
        </Link>
        <Link className={u.btn} href={localePath(locale, "/tutorial")}>
          {missing.guide}
        </Link>
      </div>
    </section>
  );
}
