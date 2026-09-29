import { OrderPersonalizationStudio } from "@/components/orders/order-personalization-studio";

type PersonalizationPageProps = {
  params: Promise<{ orderId: string }>;
};

export default async function PersonalizationPage({
  params,
}: PersonalizationPageProps) {
  const { orderId } = await params;
  return <OrderPersonalizationStudio orderId={orderId} />;
}
