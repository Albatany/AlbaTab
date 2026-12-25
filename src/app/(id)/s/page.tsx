import { Shared, sharedMetadata } from "@/components/pages/shared";

export async function generateMetadata({ searchParams }: PageProps<"/s">) {
  return sharedMetadata("id", (await searchParams).d);
}

export default async function Page({ searchParams }: PageProps<"/s">) {
  return <Shared locale="id" payload={(await searchParams).d} />;
}
