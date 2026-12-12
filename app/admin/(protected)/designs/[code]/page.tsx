import type { Metadata } from "next";
import { DesignDetail } from "@/components/design-detail";

export const metadata: Metadata = { title: "Rincian desain" };

export default async function DesignPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <DesignDetail code={code.trim().toUpperCase()} />;
}
