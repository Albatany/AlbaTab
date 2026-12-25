import { Shared, sharedMetadata } from "@/components/pages/shared";
import { readShortLink } from "@/lib/share/short-link";

export async function generateMetadata({ params }: PageProps<"/s/[id]">) {
  return sharedMetadata("id", await readShortLink((await params).id));
}

export default async function Page({ params }: PageProps<"/s/[id]">) {
  return <Shared locale="id" payload={await readShortLink((await params).id)} />;
}
