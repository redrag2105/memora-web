export type GuestContact = {
  name: string;
  phone: string;
  email: string;
};

export const EMPTY_GUEST_CONTACT: GuestContact = {
  name: "",
  phone: "",
  email: "",
};
export const GUEST_CONTACT_UPDATED_EVENT = "memora:guest-contact-updated";
const CONTACT_KEY = "memora.guest.contact";

export function normalizeGuestContact(contact: GuestContact): GuestContact {
  return {
    name: contact.name.trim(),
    phone: contact.phone.trim(),
    email: contact.email.trim().toLowerCase(),
  };
}

export function guestContactIssue(contact: GuestContact): string | null {
  const normalized = normalizeGuestContact(contact);
  if (!normalized.name) return "Enter your name.";
  if (
    !/^[+\d\s().-]+$/.test(normalized.phone) ||
    !/^\d{7,15}$/.test(normalized.phone.replace(/\D/g, ""))
  ) {
    return "Enter a valid phone number.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized.email))
    return "Enter a valid email address.";
  return null;
}

export function loadGuestContact(): GuestContact | null {
  if (typeof window === "undefined") return null;
  try {
    const value = JSON.parse(
      window.localStorage.getItem(CONTACT_KEY) ?? "null",
    );
    if (
      !value ||
      [value.name, value.phone, value.email].some(
        (field) => typeof field !== "string",
      )
    )
      return null;
    return guestContactIssue(value) ? null : normalizeGuestContact(value);
  } catch {
    return null;
  }
}

export function saveGuestContact(contact: GuestContact): GuestContact {
  const issue = guestContactIssue(contact);
  if (issue) throw new Error(issue);
  const normalized = normalizeGuestContact(contact);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(CONTACT_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new Event(GUEST_CONTACT_UPDATED_EVENT));
  }
  return normalized;
}
