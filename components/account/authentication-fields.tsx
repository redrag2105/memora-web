"use client";

import { Check, Circle, CircleAlert, Eye, EyeOff } from "lucide-react";
import { useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import type { ZodType } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import folio from "@/components/ui/folio-controls.module.css";
import { accountPasswordRequirements } from "@/lib/account-registration";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { accountTextButton } from "./account-form";

export const authenticationTextAction = cn(accountTextButton, "min-h-7 px-0 py-1 font-semibold hover:bg-transparent");
export const authenticationQuietAction = cn(authenticationTextAction, "min-h-9 font-medium text-customer-secondary");

export function AuthenticationAction({ className, ...props }: ComponentProps<typeof Button>) {
  return <Button variant="customer-primary" size="customer-lg" {...props} className={cn(folio.action, "w-full", className)} />;
}

export function AuthenticationField({ label, labelAction, accessory, description, error, className, id: explicitId, ...props }:
  ComponentProps<"input"> & { label: string; labelAction?: ReactNode; accessory?: ReactNode; description?: ReactNode; error?: string }) {
  const generatedId = useId();
  const id = explicitId ?? generatedId;
  const describedBy = [description && `${id}-description`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className={cn(customerUi.label, "gap-2")}>
      <div className="flex min-h-5 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <label htmlFor={id}>{label}</label>{labelAction}
      </div>
      <div className="relative min-w-0">
        <Input {...props} id={id} appearance="customer" className={cn(folio.field, accessory && "pe-12", className)}
          aria-invalid={error ? true : undefined} aria-describedby={describedBy || undefined} />
        {accessory}
      </div>
      {description && <div id={`${id}-description`}>{description}</div>}
      {error && <p id={`${id}-error`} role="status" className="flex items-start gap-1.5 text-[13px] leading-snug text-customer-error">
        <CircleAlert size={14} className="mt-0.5 shrink-0" aria-hidden />{error}
      </p>}
    </div>
  );
}

export function AuthenticationEmailField(props: Omit<ComponentProps<typeof AuthenticationField>, "label">) {
  return <AuthenticationField label="Email address" name="email" type="email" autoComplete="email" placeholder="you@example.com"
    inputMode="email" maxLength={254} autoCapitalize="none" spellCheck={false} required {...props} />;
}

export function AuthenticationCodeField({ error }: { error?: string }) {
  return <AuthenticationField label="Verification code" name="otp" inputMode="numeric" autoComplete="one-time-code"
    placeholder="Six digits" pattern="[0-9]{6}" maxLength={6} required error={error} className={cn(customerUi.otp, "tracking-[0.3em] placeholder:font-sans placeholder:tracking-normal")} />;
}

export function AuthenticationPasswordField({ label, policy, ...props }:
  ComponentProps<typeof AuthenticationField> & { policy?: boolean }) {
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const Icon = visible ? EyeOff : Eye;
  return (
    <AuthenticationField {...props} ref={input} label={label} type={visible ? "text" : "password"} required maxLength={128}
      spellCheck={false} autoCapitalize="none" onChange={(event) => {
        if (policy) setValue(event.currentTarget.value);
        props.onChange?.(event);
      }}
      accessory={<Button type="button" variant="customer-icon" size="customer-icon" disabled={props.disabled} className="absolute end-0.5 top-1/2 -translate-y-1/2 rounded-(--folio-control-radius)"
        onPointerDown={(event) => {
          if (event.pointerType === "mouse" && document.activeElement === input.current) event.preventDefault();
        }}
        onClick={() => {
          const field = input.current;
          const selection = field && document.activeElement === field ? [field.selectionStart, field.selectionEnd] as const : undefined;
          setVisible((current) => !current);
          if (field && selection) requestAnimationFrame(() => {
            if (document.activeElement === field) field.setSelectionRange(...selection);
          });
        }} aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}>
        <Icon aria-hidden className="size-[18px] motion-safe:animate-in motion-safe:fade-in-25 motion-safe:duration-150" />
      </Button>}
      description={policy && <ul className="mt-0.5 grid gap-x-4 gap-y-1.5 text-[13px] font-medium text-customer-muted min-[360px]:grid-cols-2">
        {accountPasswordRequirements.map(({ label: requirement, check }) => {
          const met = check.safeParse(value).success;
          return <li key={requirement} className={cn("flex items-center gap-1.5", met && "text-customer-success")}>
            {met ? <Check aria-hidden size={14} /> : <Circle aria-hidden size={10} className="mx-0.5" />}
            {requirement}<span className="sr-only">{met ? " (met)" : " (not yet met)"}</span>
          </li>;
        })}
      </ul>}
    />
  );
}

export function useAuthenticationValidation() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [validated, setValidated] = useState<string[]>([]);

  function validate<T>(form: HTMLFormElement, schema: ZodType<T>, fields?: string[]) {
    const result = schema.safeParse(Object.fromEntries(new FormData(form)));
    const nextErrors: Record<string, string> = {};
    if (!result.success) {
      for (const { path, message } of result.error.issues) {
        const name = String(path[0] ?? "");
        if (name && (!fields || fields.includes(name))) nextErrors[name] ??= message;
      }
    }
    setErrors(fields ? (previous) => {
      const next = { ...previous };
      for (const field of fields) delete next[field];
      return { ...next, ...nextErrors };
    } : nextErrors);
    if (!fields) {
      setValidated(Array.from(form.querySelectorAll("input[name]"), (input) => (input as HTMLInputElement).name));
      if (!result.success) Array.from(form.querySelectorAll<HTMLInputElement>("input[name]")).find((input) => nextErrors[input.name])?.focus();
    }
    return result;
  }

  function revalidate(form: HTMLFormElement, schema: ZodType, name: string) {
    const fields = validated.filter((field) => field === name || (name === "password" && field === "confirmPassword"));
    if (fields.length) validate(form, schema, fields);
  }

  function validateField<T>(form: HTMLFormElement, schema: ZodType<T>, name: string, focus = false) {
    setValidated((current) => current.includes(name) ? current : [...current, name]);
    const result = validate(form, schema, [name]);
    if (!result.success && focus) {
      const input = form.elements.namedItem(name);
      if (input instanceof HTMLInputElement) input.focus();
    }
    return result;
  }

  function validateOnBlur(input: HTMLInputElement, schema: ZodType) {
    if (input.form && input.value.trim()) validateField(input.form, schema, input.name);
  }

  return { errors, validate, revalidate, validateField, validateOnBlur };
}
