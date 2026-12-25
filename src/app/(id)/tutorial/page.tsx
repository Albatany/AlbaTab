import { Tutorial } from "@/components/pages/tutorial";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata("id", "/tutorial");

export default function Page() {
  return <Tutorial locale="id" />;
}
