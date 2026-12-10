import { redirect } from "next/navigation";
import { z } from "zod";
import { deliveryNoticeOrderHref } from "@/lib/delivery-appointment";

export default async function DeliveryNoticePage({ params, searchParams }: {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  const [path, query] = await Promise.all([params, searchParams]);
  const orderId = z.uuid().safeParse(path.orderId).data?.toLowerCase();
  const noticeId = z.uuid().safeParse(query.notice).data?.toLowerCase();
  redirect(orderId ? deliveryNoticeOrderHref(orderId, noticeId) : "/order-status");
}
