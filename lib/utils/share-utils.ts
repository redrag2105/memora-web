"use client";

import type { Product } from "@/components/shop/product-data";
import type { SerializableProduct } from "@/types/product-types";

type ShareableProduct = Product | SerializableProduct;

interface ShareOptions {
  title: string;
  text: string;
  url: string;
}

// Get current page URL
const getProductUrl = (productId: string): string => {
  if (typeof window !== "undefined") {
    return `${window.location.origin}/studio/${productId}`;
  }
  return `/studio/${productId}`;
};

// Share to Facebook
export const shareToFacebook = (product: ShareableProduct) => {
  const url = getProductUrl(product.id);
  const shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(`Check out ${product.name} - ${product.description}`)}`;

  window.open(shareUrl, "_blank", "width=600,height=400,scrollbars=yes");
};

// Share to Twitter/X
export const shareToTwitter = (product: ShareableProduct) => {
  const url = getProductUrl(product.id);
  const text = `Discover ${product.name} from BioRing — ${product.subtitle}`;
  const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;

  window.open(shareUrl, "_blank", "width=600,height=400,scrollbars=yes");
};

// Share to Pinterest
export const shareToPinterest = (product: ShareableProduct) => {
  const url = getProductUrl(product.id);
  const shareUrl = `https://pinterest.com/pin/create/button/?url=${encodeURIComponent(url)}&media=${encodeURIComponent(product.image)}&description=${encodeURIComponent(`${product.name} - ${product.description}`)}`;

  window.open(shareUrl, "_blank", "width=600,height=600,scrollbars=yes");
};

// Share via Email
export const shareViaEmail = (product: ShareableProduct) => {
  const url = getProductUrl(product.id);
  const subject = `${product.name} — BioRing`;
  const body = `I found this amazing orchid cultivation product:\n\n${product.name}\n${product.description}\n\nPrice: $${product.price}\n\nCheck it out here: ${url}`;

  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};

// Copy link to clipboard
export const copyProductLink = async (product: ShareableProduct): Promise<boolean> => {
  const url = getProductUrl(product.id);

  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch (err) {
    // Fallback for older browsers
    const textArea = document.createElement("textarea");
    textArea.value = url;
    textArea.style.position = "fixed";
    textArea.style.left = "-999999px";
    document.body.appendChild(textArea);
    textArea.select();

    try {
      document.execCommand("copy");
      document.body.removeChild(textArea);
      return true;
    } catch (e) {
      document.body.removeChild(textArea);
      return false;
    }
  }
};

// Native Web Share API (for mobile)
export const nativeShare = async (product: ShareableProduct): Promise<boolean> => {
  const url = getProductUrl(product.id);

  if (navigator.share) {
    try {
      await navigator.share({
        title: product.name,
        text: `${product.name} - ${product.description}`,
        url: url,
      });
      return true;
    } catch (err) {
      // User cancelled or error
      return false;
    }
  }

  return false;
};

// Check if native share is supported
export const isNativeShareSupported = (): boolean => {
  return typeof navigator !== "undefined" && !!navigator.share;
};
