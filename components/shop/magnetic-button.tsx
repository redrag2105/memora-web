"use client";

import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

import { useRef } from "react";
import { useMagneticEffect } from "./use-magnetic-effect";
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
  useMagneticEffect(buttonRef, 0.4);

  const baseStyles =
    "magnetic-btn relative inline-flex items-center justify-center gap-3 font-medium transition-all duration-300 rounded-sm overflow-hidden group cursor-pointer";

  const variants = {
    primary: tw.btnPrimary,
    secondary: "bg-ring-accent text-ring-secondary hover:opacity-90",
    outline: tw.btnOutline,
    ghost: "text-ring-primary hover:bg-ring-primary/5",
  };

  const sizes = {
    sm: "px-6 py-3 text-sm",
    md: "px-8 py-4 text-base",
    lg: "px-10 py-4 text-base md:px-12 md:py-5",
  };

  return (
    <button
      ref={buttonRef}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      style={style}
      className={cn(
        baseStyles,
        variants[variant],
        sizes[size],
        className,
        disabled && "cursor-not-allowed opacity-70",
      )}
    >
      {showIcon ? (
        <>
          <span className="relative z-10 flex items-center gap-2 transition-transform duration-200 group-hover:-translate-x-0.5">
            {children}
          </span>
          <ArrowRight
            size={size === "lg" ? 20 : size === "sm" ? 16 : 18}
            className="relative z-10 transition-all duration-300 group-hover:translate-x-1"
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
