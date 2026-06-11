export interface BookingFormData {
  expertId: string;
  date: string;
  time: string;
  topic: string;
  message: string;
  name: string;
  email: string;
  phone: string;
}

export interface BookingSlot {
  time: string;
  available: boolean;
}

export interface Booking {
  id: string;
  expertId: string;
  expertName: string;
  date: string;
  time: string;
  topic: string;
  message: string;
  status: "pending" | "confirmed" | "cancelled";
  createdAt: string;
}
