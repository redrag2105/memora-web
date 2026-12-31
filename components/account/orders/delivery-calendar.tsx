import folio from "./order-folio.module.css";
import { useState } from "react";
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Sun, Sunrise, Sunset } from "lucide-react";
import { OperationalDialog } from "@/components/ui/folio-dialogs";
import type { DeliveryAppointmentInput, DeliveryAppointmentView } from "@/lib/delivery-appointment";
import styles from "./order-actions.module.css";

const labels: Record<string, string> = { AM: "08:00 – 12:00", PM: "13:00 – 18:00", FLEXIBLE: "Morning or afternoon" };
export const windowLabel = (slot: string) => labels[slot] ?? slot;
const fullDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });
type Slot = DeliveryAppointmentInput["timeWindow"];

const periods = {
  AM: { label: "Morning", icon: Sunrise },
  PM: { label: "Afternoon", icon: Sun },
  FLEXIBLE: { label: "Either", icon: Sunset },
};
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export function DeliveryCalendar({ orderNo, booking, current, pending, disabled, onConfirm }: {
  orderNo?: string;
  booking: NonNullable<DeliveryAppointmentView["booking"]>; current: string | null;
  pending: boolean; disabled: boolean; onConfirm: (date: string, slot?: Slot) => void;
}) {
  const [page, setPage] = useState(0);
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState<Slot>();
  const months = Array.from(new Set(booking.dates.map(day => day.slice(0, 7)))).sort();
  const month = months[page] ?? months[0];
  const first = new Date(month + "-01");
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const windows = booking.windows?.[date];
  const selected = date ? new Date(date) : null;
  const PeriodIcon = slot && periods[slot].icon;
  function selectDay(value: string) {
    setDate(value);
    setSlot(undefined);
  }
  return <OperationalDialog overlayClassName={folio.documentOverlay} atelierMotion contentClassName={styles.schedule} pending={pending}
    onOpenChange={() => { setPage(0); selectDay(""); }}
    title={<>{current ? "Reschedule" : "Schedule"} <em>delivery</em></>}
    description={<>
      {orderNo && <span className={styles.orderNumber}>{orderNo}</span>}
      {selected ? <span className={styles.stamp}>
        <span>{weekday.format(selected)}</span>
        <em>{selected.getUTCDate()} {monthName.format(selected)}</em>
        <span>{selected.getUTCFullYear()}</span>
        {PeriodIcon && slot && <strong><PeriodIcon size={22} aria-hidden />{windowLabel(slot)}</strong>}
      </span> : <span className={styles.prompt}>
        {current ? <>Currently scheduled for <strong>{fullDate.format(new Date(current))}</strong> Your date stays in place until you confirm a change.</>
          : "Choose an available date for your delivery address."}
      </span>}
    </>}
    trigger={<button type="button" disabled={pending || disabled}><CalendarDays size={17} aria-hidden />
      {current ? "Reschedule delivery" : "Choose a date"}</button>}>
    <div className={styles.calendar}>
      <div className={styles.month}>
        <button type="button" aria-label="Previous month" disabled={!page || pending} onClick={() => { setPage(page - 1); selectDay(""); }}><ChevronLeft /></button>
        <strong aria-live="polite">{monthName.format(first)} <em>{first.getUTCFullYear()}</em></strong>
        <button type="button" aria-label="Next month" disabled={page >= months.length - 1 || pending} onClick={() => { setPage(page + 1); selectDay(""); }}><ChevronRight /></button>
      </div>
      <div className={styles.days} role="group" aria-label="Available delivery dates">
        {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d => <span key={d}>{d}</span>)}
        {Array.from({ length: count }, (_, i) => {
          const key = month + "-" + String(i + 1).padStart(2, "0");
          return <button type="button" key={key} aria-label={fullDate.format(new Date(key))}
            style={!i ? { gridColumnStart: (first.getUTCDay() + 6) % 7 + 1 } : undefined}
            disabled={pending || !booking.dates.includes(key) || (booking.windows && !booking.windows[key]?.length)} aria-pressed={date === key} onClick={() => selectDay(key)}>{i + 1}</button>;
        })}
      </div>
      {booking.windows && <fieldset disabled={pending} className={styles.windows}>
        <legend>Delivery window <span>Vietnam time</span></legend>
        {windows ? <div className={styles.slots}>
          {windows.map(value => <button key={value} type="button" data-period={value}
            aria-label={windowLabel(value)} aria-pressed={slot === value} onClick={() => setSlot(value)}>
            <b>{periods[value].label}</b> {windowLabel(value)}
            {slot === value && <Check size={22} aria-hidden />}
          </button>)}
        </div> : <p>Choose a date to see available times.</p>}
      </fieldset>}
      {booking.freeRebook && <p>There’s no charge to rebook this delivery.</p>}
      {booking.holdForPayment && <p>Pay the remaining balance before the hold expires to secure the date.</p>}
      <div className={styles.bookingFooter}>
        <span role="status">{selected && shortDate.format(selected)}{slot && " · " + windowLabel(slot)}</span>
        <button type="button" className={styles.confirm} disabled={!date || pending || disabled || Boolean(booking.windows && !slot)}
          onClick={() => onConfirm(date, slot)}>
          {pending ? "Confirming…" : booking.holdForPayment ? "Hold delivery date" : current ? "Confirm new schedule" : "Book delivery"}
          <ArrowRight aria-hidden size={20} />
        </button>
      </div>
    </div>
  </OperationalDialog>;
}
