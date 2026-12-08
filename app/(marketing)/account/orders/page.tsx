import { redirect } from "next/navigation";
import { z } from "zod";

export const dynamic = "force-dynamic";

export default async function AccountOrdersPage({ searchParams }: {
  searchParams: Promise<{ order?: string | string[]; view?: string | string[] }>;
}) {
  const { order, view } = await searchParams;
  const orderId = z.uuid().safeParse(order).data;
  const query = new URLSearchParams();
  if (orderId) query.set("order", orderId.toLowerCase());
  if (view === "guest") query.set("view", view);
  redirect(query.size ? `/order-status?${query}` : "/order-status");
}
