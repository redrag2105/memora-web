import { RingStudioPage } from "@/components/shop";

type DesignProductPageProps = {
  params: Promise<{
    productId: string;
  }>;
};

export default async function DesignProductPage({
  params,
}: DesignProductPageProps) {
  const { productId } = await params;

  return <RingStudioPage productId={productId} />;
}
