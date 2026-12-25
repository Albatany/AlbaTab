import { Faq } from "@/components/pages/faq";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata("id", "/faq");

export default function Page() {
  return <Faq locale="id" />;
}
