import type { Metadata } from "next";
import { SITE } from "@/lib/seo/metadata";

/** Each language brings its own <html>. This only gives the social images in this folder their address. */
export const metadata: Metadata = { metadataBase: new URL(SITE) };

export default function Layout({ children }: LayoutProps<"/">) {
  return children;
}
