"use client";

import { useState, useRef } from "react";
import type { Product } from "@/components/shop/product-data";
import type { SerializableProduct } from "@/types/product-types";
import {
  shareToFacebook,
  shareToTwitter,
  shareToPinterest,
  shareViaEmail,
  copyProductLink,
  nativeShare,
  isNativeShareSupported,
} from "@/lib/utils/share-utils";
import { Facebook, Twitter, Link2, Mail, X } from "lucide-react";
import gsap from "gsap";

type ShareableProduct = Product | SerializableProduct;

interface ShareDropdownProps {
  product: ShareableProduct;
  isOpen: boolean;
  onClose: () => void;
}

export function ShareDropdown({
  product,
  isOpen,
  onClose,
}: ShareDropdownProps) {
  const [copied, setCopied] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const handleCopyLink = async () => {
    const success = await copyProductLink(product);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const shareOptions = [
    {
      label: "Facebook",
      icon: Facebook,
      onClick: () => shareToFacebook(product),
      color: "hover:bg-blue-50 hover:text-blue-600",
    },
    {
      label: "Twitter",
      icon: Twitter,
      onClick: () => shareToTwitter(product),
      color: "hover:bg-sky-50 hover:text-sky-500",
    },
    {
      label: "Pinterest",
      icon: () => (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M12 0a12 12 0 0 0-4.37 23.17c-.1-.94-.2-2.4.04-3.43l1.4-5.96s-.37-.73-.37-1.8c0-1.7.98-2.96 2.2-2.96 1.04 0 1.54.78 1.54 1.7 0 1.04-.66 2.6-1 4.04-.29 1.2.6 2.18 1.78 2.18 2.14 0 3.78-2.26 3.78-5.5 0-2.88-2.07-4.9-5.02-4.9-3.42 0-5.43 2.57-5.43 5.22 0 1.03.4 2.14.9 2.74a.36.36 0 0 1 .08.35l-.33 1.36c-.05.22-.18.27-.4.16-1.5-.7-2.43-2.88-2.43-4.64 0-3.78 2.75-7.26 7.92-7.26 4.16 0 7.4 2.97 7.4 6.93 0 4.14-2.6 7.46-6.22 7.46-1.22 0-2.36-.63-2.75-1.38l-.75 2.85c-.27 1.04-1 2.35-1.49 3.14A12 12 0 1 0 12 0z" />
        </svg>
      ),
      onClick: () => shareToPinterest(product),
      color: "hover:bg-red-50 hover:text-red-600",
    },
    {
      label: "Email",
      icon: Mail,
      onClick: () => shareViaEmail(product),
      color: "hover:bg-gray-50 hover:text-gray-600",
    },
    {
      label: copied ? "Copied!" : "Copy Link",
      icon: Link2,
      onClick: handleCopyLink,
      color: copied
        ? "bg-green-50 text-green-600"
        : "hover:bg-ring-accent/10 hover:text-ring-accent",
    },
  ];

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-40" onClick={onClose} />

      {/* Dropdown */}
      <div
        ref={dropdownRef}
        className="absolute top-full right-0 z-50 mt-2 w-56 origin-top-right animate-in duration-200 zoom-in-95 fade-in"
      >
        <div className="overflow-hidden rounded-2xl border border-ink/5 bg-white shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-ink/5 px-4 py-3">
            <span className="text-sm font-semibold text-ink">
              Share Product
            </span>
            <button
              onClick={onClose}
              className="flex h-6 w-6 items-center justify-center rounded-full text-ink/40 transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <X size={14} />
            </button>
          </div>

          {/* Share Options */}
          <div className="p-2">
            {shareOptions.map((option) => {
              const Icon = option.icon;
              return (
                <button
                  key={option.label}
                  onClick={() => {
                    option.onClick();
                    if (
                      option.label !== "Copy Link" &&
                      option.label !== "Copied!"
                    ) {
                      onClose();
                    }
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-ink/70 transition-all ${option.color}`}
                >
                  <Icon className="h-5 w-5" />
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}

// Simple share button that tries native share first, then shows dropdown
interface ShareButtonProps {
  product: ShareableProduct;
  className?: string;
}

export function ShareButton({ product, className = "" }: ShareButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleClick = async () => {
    // Try native share first on mobile
    if (isNativeShareSupported()) {
      const shared = await nativeShare(product);
      if (shared) return;
    }

    // Show dropdown
    setIsOpen(true);
  };

  return (
    <div className="relative">
      <button
        onClick={handleClick}
        className={`flex h-14 w-14 items-center justify-center rounded-full border border-ink/10 bg-white text-ink transition-all hover:border-ring-accent hover:text-ring-accent ${className}`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </svg>
      </button>

      <ShareDropdown
        product={product}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
      />
    </div>
  );
}
