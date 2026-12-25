import { Shared, sharedMetadata } from "@/components/pages/shared";
import { readShortLink } from "@/lib/share/short-link";

export async function generateMetadata({ params }: PageProps<"/en/s/[id]">) {
  return sharedMetadata("en", await readShortLink((await params).id));
}

export default async function Page({ params }: PageProps<"/en/s/[id]">) {
  return <Shared locale="en" payload={await readShortLink((await params).id)} />;
}
