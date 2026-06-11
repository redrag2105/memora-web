import { BookingSlot } from "@/types/booking-types";

// Consultation topics
export const CONSULTATION_TOPICS = [
  "General Orchid Care",
  "Pest & Disease Issues",
  "Repotting & Transplanting",
  "Watering & Fertilizing",
  "Light & Temperature",
  "Bloom Cycle Help",
  "Species Identification",
  "Greenhouse Setup",
  "Other",
] as const;

export type ConsultationTopic = (typeof CONSULTATION_TOPICS)[number];

// Generate available time slots
export const AVAILABLE_TIME_SLOTS: BookingSlot[] = [
  { time: "09:00", available: true },
  { time: "09:30", available: true },
  { time: "10:00", available: true },
  { time: "10:30", available: true },
  { time: "11:00", available: true },
  { time: "11:30", available: true },
  { time: "14:00", available: true },
  { time: "14:30", available: true },
  { time: "15:00", available: true },
  { time: "15:30", available: true },
  { time: "16:00", available: true },
  { time: "16:30", available: true },
];

// Get next 14 available days (excluding weekends)
export function getAvailableDates(): Date[] {
  const dates: Date[] = [];
  const today = new Date();
  let current = new Date(today);
  current.setDate(current.getDate() + 1); // Start from tomorrow

  while (dates.length < 14) {
    const dayOfWeek = current.getDay();
    // Skip weekends (0 = Sunday, 6 = Saturday)
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      dates.push(new Date(current));
    }
    current.setDate(current.getDate() + 1);
  }

  return dates;
}

// Format date for display
export function formatBookingDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

// Format date for form value
export function formatDateValue(date: Date): string {
  return date.toISOString().split("T")[0];
}
