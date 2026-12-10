"use client";

import { Button } from "@/components/ui/button";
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

  const variants = {
    primary: "customer-primary",
    secondary: "customer-secondary",
    outline: "customer-secondary",
    ghost: "customer-tertiary",
  } as const;

  const sizes = {
    sm: "customer-sm",
    md: "customer",
    lg: "customer-lg",
  } as const;

  return (
    <Button
      ref={buttonRef}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      style={style}
      variant={variants[variant]}
      size={sizes[size]}
      className={cn("magnetic-btn group relative overflow-hidden", className)}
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
    </Button>
  );
}
