"use client";

import { useId } from "react";
import { Input } from "@/components/ui/input";
import type { GuestContact } from "@/lib/prototype/guest-contact";
import { customerUi } from "@/lib/ui/memora-tw";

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
        <div key={field.key} className={customerUi.label}>
          <label
            htmlFor={`${prefix}-${field.key}`}
          >
            {field.label}
          </label>
          <Input
            appearance="customer"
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
          />
        </div>
      ))}
    </fieldset>
  );
}
