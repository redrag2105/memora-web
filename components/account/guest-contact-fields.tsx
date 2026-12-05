"use client";

import { useId } from "react";
import type { GuestContact } from "@/lib/prototype/guest-contact";

export function GuestContactFields({
  contact,
  onChange,
  disabled = false,
}: {
  contact: GuestContact;
  onChange: (contact: GuestContact) => void;
  disabled?: boolean;
}) {
  const prefix = useId();
  return (
    <fieldset disabled={disabled} className="space-y-4 disabled:opacity-70">
      <legend className="sr-only">Contact details</legend>
      {(
        [
          {
            key: "name",
            label: "Full name",
            type: "text",
            autoComplete: "name",
            maxLength: 120,
          },
          {
            key: "phone",
            label: "Phone number",
            type: "tel",
            autoComplete: "tel",
            maxLength: 30,
          },
          {
            key: "email",
            label: "Email address",
            type: "email",
            autoComplete: "email",
            maxLength: 254,
          },
        ] as const
      ).map((field) => (
        <div key={field.key}>
          <label
            htmlFor={`${prefix}-${field.key}`}
            className="mb-2 block text-xs text-shop-muted"
          >
            {field.label}
          </label>
          <input
            id={`${prefix}-${field.key}`}
            name={field.key}
            type={field.type}
            autoComplete={field.autoComplete}
            maxLength={field.maxLength}
            required
            value={contact[field.key]}
            onChange={(event) =>
              onChange({ ...contact, [field.key]: event.target.value })
            }
            className="w-full rounded-xl border border-ring-primary/15 bg-white px-4 py-3 text-sm text-ring-primary transition-colors outline-none focus:border-ring-accent focus:ring-2 focus:ring-ring-accent/15 disabled:bg-ring-background"
          />
        </div>
      ))}
    </fieldset>
  );
}
