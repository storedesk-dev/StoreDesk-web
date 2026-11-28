import type { Metadata } from "next";
import { StorePage } from "./StorePage";

export const metadata: Metadata = { title: "Your store" };

export default async function StoreDetailPage({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  return <StorePage storeId={storeId} />;
}
