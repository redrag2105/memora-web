"use client";

import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Popover, Select } from "radix-ui";
import { useState, type ReactNode } from "react";
import { DayPicker } from "react-day-picker";
import { orderTimeZone } from "@/lib/orders/order-gallery-query";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { cn } from "@/lib/utils";
import s from "./order-fields.module.css";

export function OrderSelect<T extends string>({ label, value, options, onChange, children, classNames }: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
  children?: ReactNode;
  classNames?: Partial<Record<"field" | "control" | "menu" | "item", string>>;
}) {
  const control = <Select.Root value={value} onValueChange={next => onChange(next as T)}>
    <Select.Trigger className={cn(children ? s.ring : s.control, classNames?.control)} aria-label={label} data-value={value}>
      <span key={value} className={s.value}>{children ?? options.find(([key]) => key === value)?.[1]}</span>
      <Select.Icon asChild><ChevronDown size={16} aria-hidden /></Select.Icon>
    </Select.Trigger>
    <Select.Portal>
      <Select.Content position="popper" align={children ? "center" : "start"} sideOffset={6} collisionPadding={12}
        className={cn(s.menu, classNames?.menu)} data-rings={children ? "" : undefined} data-lenis-prevent>
        <Select.Viewport className={s.options}>
          {options.map(([key, text]) =>
            <Select.Item key={key} value={key} textValue={text} className={cn(s.item, classNames?.item)}>
              <Select.ItemText>{text}</Select.ItemText>
              <Select.ItemIndicator><Check size={16} aria-hidden /></Select.ItemIndicator>
            </Select.Item>)}
        </Select.Viewport>
      </Select.Content>
    </Select.Portal>
  </Select.Root>;
  return children ? control : <div className={cn(s.field, classNames?.field)}>{label}{control}</div>;
}

// DayPicker works with local calendar days. Keep the API's date-only values independent of the browser offset.
const vietnamDay = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: orderTimeZone });
const localDay = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short" });
const displayDay = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });
const parseDay = (value?: string) => value ? new Date(value + "T12:00:00") : undefined;

export function OrderDate({ label, value, min, max, onChange }: {
  label: string;
  value?: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseDay(value);
  const start = parseDay(min);
  const end = parseDay(max);
  const today = parseDay(vietnamDay.format(new Date()))!;
  function choose(day?: Date) {
    onChange(day ? localDay.format(day) : "");
    setOpen(false);
  }

  return <div className={s.field}>{label}
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className={s.control} type="button" aria-label={label} aria-description={selected && displayDay.format(selected)}>
        <span key={value} className={s.value}>{selected ? displayDay.format(selected) : "Select date"}</span>
        <CalendarDays size={16} aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} collisionPadding={10} className={s.calendar}
          aria-label={label + " calendar"} data-lenis-prevent
          onOpenAutoFocus={event => {
            const day = (event.target as HTMLElement).querySelector<HTMLButtonElement>(
              "td[aria-selected=true] button, td[data-today] button:enabled"
            ) ?? (event.target as HTMLElement).querySelector<HTMLButtonElement>("td button:enabled");
            if (day) { event.preventDefault(); day.focus({ preventScroll: true }); }
          }}>
          <DayPicker mode="single" animate={open && !prefersReducedMotion()} required selected={selected} today={today} weekStartsOn={1}
            defaultMonth={selected ?? start ?? end ?? today} startMonth={start} endMonth={end}
            disabled={start ? { before: start } : end ? { after: end } : undefined}
            onSelect={choose} navLayout="around"
            classNames={{ month: s.month, month_caption: s.caption, button_previous: s.prev, button_next: s.next }}
            components={{ Chevron: ({ orientation }) => orientation === "left" ? <ChevronLeft size={18} /> : <ChevronRight size={18} /> }} />
          <div className={s.shortcuts}>
            <button type="button" disabled={!selected} onClick={() => choose()}>Clear</button>
            <button type="button" disabled={Boolean((start && start > today) || (end && end < today))} onClick={() => choose(today)}>Today</button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  </div>;
}
