import type { StoreContact } from "@/lib/ui/storefront-links";

export function readStoreContact(): StoreContact {
  const phone = process.env.MEMORA_STORE_PHONE?.trim();
  const email = process.env.MEMORA_STORE_EMAIL?.trim();
  return {
    phone: phone && /^\+?\d{8,15}$/.test(phone.replace(/[ ().-]/g, "")) ? phone : undefined,
    email: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined,
  };
}
