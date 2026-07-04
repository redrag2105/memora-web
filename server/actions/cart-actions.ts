"use server";

/** Prototype stub — cart API chưa có. */
export async function addToCartAction({
  productId,
  quantity,
}: {
  productId: string;
  quantity: number;
}) {
  return {
    data: {
      success: true,
      message: `Added ${quantity}× ${productId} (demo cart)`,
    },
  };
}
