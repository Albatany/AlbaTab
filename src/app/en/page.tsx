import { Home } from "@/components/pages/home";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata("en", "/");

export default function Page() {
  return <Home locale="en" />;
}
