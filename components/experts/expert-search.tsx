"use client";

import { Input } from "@/components/ui/input";

interface ExpertSearchProps {
  value: string;
  onChange: (value: string) => void;
}

export function ExpertSearch({ value, onChange }: ExpertSearchProps) {
  return (
    <div className="relative w-full max-w-md">
      {/* Search Icon */}
      <svg
        className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-muted-foreground"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
        />
      </svg>

      <Input
        type="text"
        placeholder="Search experts by name or specialty..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 rounded-xl border-slate-200 bg-white pr-4 pl-10 focus-visible:border-ring-accent focus-visible:ring-ring-accent/20"
      />

      {/* Clear Button */}
      {value && (
        <button
          onClick={() => onChange("")}
          className="absolute top-1/2 right-3 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-slate-100 transition-colors hover:bg-slate-200"
        >
          <svg
            className="h-3 w-3 text-slate-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={3}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      )}
    </div>
  );
}
