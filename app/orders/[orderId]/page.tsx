import { redirect } from "next/navigation";
import { z } from "zod";

export default async function OrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const id = z.uuid().safeParse(orderId).data;
  redirect(id ? "/order-status?order=" + id.toLowerCase() : "/order-status");
}
