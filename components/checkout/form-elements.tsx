"use client";

import { forwardRef, useRef, useImperativeHandle, useCallback } from "react";
import { useInputValidation } from "./use-checkout-animations";
import { cn } from "@/lib/utils";

// ============================================
// Animated Input Component
// ============================================
export interface AnimatedInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  success?: boolean;
}

export interface AnimatedInputRef {
  focus: () => void;
  shake: () => void;
}

export const AnimatedInput = forwardRef<AnimatedInputRef, AnimatedInputProps>(
  ({ label, error, success, className, ...props }, ref) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const errorRef = useRef<HTMLParagraphElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const {
      shakeInput,
      showError,
      hideError,
      successBorder,
      errorBorder,
      resetBorder,
    } = useInputValidation();

    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      shake: () => {
        if (containerRef.current) {
          shakeInput(containerRef.current);
        }
      },
    }));

    // Handle error state changes
    const prevError = useRef<string | undefined>(undefined);
    if (error !== prevError.current) {
      if (error && errorRef.current) {
        showError(errorRef.current);
        if (inputRef.current) errorBorder(inputRef.current);
      } else if (!error && errorRef.current && prevError.current) {
        hideError(errorRef.current);
        if (inputRef.current) resetBorder(inputRef.current);
      }
      prevError.current = error;
    }

    // Handle success state
    const prevSuccess = useRef<boolean | undefined>(undefined);
    if (success !== prevSuccess.current) {
      if (success && inputRef.current) {
        successBorder(inputRef.current);
      } else if (!success && inputRef.current && !error) {
        resetBorder(inputRef.current);
      }
      prevSuccess.current = success;
    }

    return (
      <div ref={containerRef} className="space-y-1.5">
        <label className="block text-sm font-medium text-ring-primary/70">
          {label}
          {props.required && <span className="ml-0.5 text-red-500">*</span>}
        </label>
        <input
          ref={inputRef}
          className={cn(
            "w-full rounded-lg border border-ring-primary/10 bg-white px-4 py-3 text-sm transition-shadow",
            "placeholder:text-ring-primary/40",
            "focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20 focus:outline-none",
            error && "border-red-500 focus:border-red-500 focus:ring-red-100",
            success &&
              "border-green-500 focus:border-green-500 focus:ring-green-100",
            className,
          )}
          {...props}
        />
        <p
          ref={errorRef}
          className="overflow-hidden text-xs text-red-500"
          style={{ height: error ? "auto" : 0, opacity: error ? 1 : 0 }}
        >
          {error}
        </p>
      </div>
    );
  },
);

AnimatedInput.displayName = "AnimatedInput";

// ============================================
// Animated Select Component
// ============================================
export interface AnimatedSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  options: { value: string; label: string }[];
}

export const AnimatedSelect = forwardRef<
  HTMLSelectElement,
  AnimatedSelectProps
>(({ label, error, options, className, ...props }, ref) => {
  const selectRef = useRef<HTMLSelectElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  const { showError, hideError, errorBorder, resetBorder } =
    useInputValidation();

  // Handle error state changes
  const prevError = useRef<string | undefined>(undefined);
  if (error !== prevError.current) {
    if (error && errorRef.current) {
      showError(errorRef.current);
      if (selectRef.current) errorBorder(selectRef.current);
    } else if (!error && errorRef.current && prevError.current) {
      hideError(errorRef.current);
      if (selectRef.current) resetBorder(selectRef.current);
    }
    prevError.current = error;
  }

  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-ring-primary/70">
        {label}
        {props.required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      <select
        ref={ref || selectRef}
        className={cn(
          "w-full appearance-none rounded-lg border border-ring-primary/10 bg-white px-4 py-3 text-sm",
          "focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/20 focus:outline-none",
          "bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2224%22%20height%3D%2224%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%239ca3af%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')]",
          "bg-[length:20px] bg-[right_12px_center] bg-no-repeat pr-10",
          error && "border-red-500 focus:border-red-500 focus:ring-red-100",
          className,
        )}
        {...props}
      >
        <option value="">Select...</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <p
        ref={errorRef}
        className="overflow-hidden text-xs text-red-500"
        style={{ height: error ? "auto" : 0, opacity: error ? 1 : 0 }}
      >
        {error}
      </p>
    </div>
  );
});

AnimatedSelect.displayName = "AnimatedSelect";

// ============================================
// Submit Button with Loading/Success States
// ============================================
interface SubmitButtonProps {
  isLoading?: boolean;
  isSuccess?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}

export const SubmitButton = forwardRef<HTMLButtonElement, SubmitButtonProps>(
  ({ isLoading, isSuccess, onClick, children, className }, ref) => {
    return (
      <button
        ref={ref}
        type="submit"
        onClick={onClick}
        disabled={isLoading || isSuccess}
        className={cn(
          "relative flex h-14 w-full items-center justify-center overflow-hidden rounded-lg bg-black font-medium text-white",
          "transition-colors hover:opacity-90",
          "disabled:cursor-not-allowed",
          className,
        )}
      >
        {/* Text */}
        <span className="btn-text">{children}</span>

        {/* Loading Spinner */}
        <span
          className="btn-spinner absolute"
          style={{ opacity: 0, transform: "scale(0.5)" }}
        >
          <svg className="h-6 w-6 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        </span>

        {/* Success Checkmark */}
        <span
          className="btn-check absolute"
          style={{ opacity: 0, transform: "scale(0.5)" }}
        >
          <svg
            className="h-7 w-7"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="3"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M5 13l4 4L19 7"
            />
          </svg>
        </span>
      </button>
    );
  },
);

SubmitButton.displayName = "SubmitButton";
