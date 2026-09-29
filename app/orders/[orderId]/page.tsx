import { PrototypeOrderPage } from "@/components/orders/prototype-order-page";

type OrderPageProps = {
  params: Promise<{ orderId: string }>;
};

export default async function OrderPage({ params }: OrderPageProps) {
  const { orderId } = await params;
  return <PrototypeOrderPage orderId={orderId} />;
}
