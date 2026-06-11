"use client";

import { useRef } from "react";
import { useMagneticEffect } from "./use-shop-animations";
import { ArrowRight } from "lucide-react";

interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  showIcon?: boolean;
  disabled?: boolean;
  style?: React.CSSProperties;
}

export function MagneticButton({
  children,
  className = "",
  onClick,
  variant = "primary",
  size = "md",
  showIcon = true,
  disabled = false,
  style,
}: MagneticButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  // useMagneticEffect(buttonRef, 0.4);

  const baseStyles =
    "magnetic-btn relative inline-flex items-center justify-center gap-3 font-semibold transition-all duration-300 rounded-full overflow-hidden group cursor-pointer";

  const variants = {
    primary: "bg-ink text-paper hover:shadow-lg hover:shadow-ink/10",
    secondary:
      "bg-orchid-main text-paper hover:shadow-lg hover:shadow-orchid-main/20",
    outline: "border-2 border-ink text-ink hover:bg-ink hover:text-paper",
    ghost: "text-ink hover:bg-ink/5",
  };

  const sizes = {
    sm: "px-6 py-3 text-sm",
    md: "px-8 py-4 text-base",
    lg: "px-12 py-5 text-lg",
  };

  return (
    <button
      ref={buttonRef}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      style={style}
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className} ${disabled ? "cursor-not-allowed opacity-70" : ""}`}
    >
      {/* Animated background fill - more subtle, fresher purple */}
      <span className="absolute inset-0 -z-10 origin-left scale-x-0 bg-orchid-main transition-transform duration-300 ease-out group-hover:scale-x-100" />

      {showIcon ? (
        <>
          <span className="relative z-10 flex items-center gap-2 transition-transform duration-200">
            {children}
          </span>
          <ArrowRight
            size={size === "lg" ? 22 : size === "sm" ? 16 : 18}
            className="relative z-10 transition-all duration-300"
          />
        </>
      ) : (
        <span className="relative z-10 flex items-center gap-2">
          {children}
        </span>
      )}
    </button>
  );
}
