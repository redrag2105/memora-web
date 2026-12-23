"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { useRef } from "react";
import { useMagneticEffect } from "./use-magnetic-effect";

interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  style?: React.CSSProperties;
}

export function MagneticButton({
  children,
  className = "",
  onClick,
  variant = "primary",
  size = "md",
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
      <span className="relative z-10 flex items-center gap-2">{children}</span>
    </Button>
  );
}
