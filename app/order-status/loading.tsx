import { OrderGalleryLoading } from "@/components/account/orders/order-gallery";
import { customerUi } from "@/lib/ui/memora-tw";

export default function Loading() {
  return <main className={customerUi.page} data-route-loading="Orders">
    <div className={`${customerUi.container} max-w-[1160px] pt-12 pb-16`}><OrderGalleryLoading /></div>
  </main>;
}
