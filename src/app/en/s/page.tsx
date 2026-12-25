import { Shared, sharedMetadata } from "@/components/pages/shared";

export async function generateMetadata({ searchParams }: PageProps<"/en/s">) {
  return sharedMetadata("en", (await searchParams).d);
}

export default async function Page({ searchParams }: PageProps<"/en/s">) {
  return <Shared locale="en" payload={(await searchParams).d} />;
}
