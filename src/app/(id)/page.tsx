import { Home } from "@/components/pages/home";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata("id", "/");

export default function Page() {
  return <Home locale="id" />;
}
