"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  resetKey?: string;
  onError?: () => void;
}

interface State {
  hasError: boolean;
  resetKey?: string;
}

export class RingCanvasErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true };
  }

  static getDerivedStateFromProps({ resetKey }: Props, state: State): State | null {
    return resetKey === state.resetKey ? null : { hasError: false, resetKey };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (this.props.onError) {
      this.props.onError();
      return;
    }
    console.warn("[LivingRingCanvas]", error.message, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div className="flex h-full w-full items-center justify-center">
            <svg
              viewBox="0 0 200 200"
              className="h-[70%] w-[70%] text-ring-accent/60"
              aria-hidden
              fill="none"
            >
              <path
                d="M 32 100 Q 48 68, 64 100 T 96 92 T 128 108 T 160 96 T 168 100"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        )
      );
    }

    return this.props.children;
  }
}
