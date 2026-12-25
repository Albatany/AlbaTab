import "../globals.css";
import { Root } from "@/components/chrome/root";

export { siteMetadata as metadata, viewport } from "@/lib/seo/metadata";

export default function Layout({ children }: LayoutProps<"/">) {
  return <Root locale="id">{children}</Root>;
}
