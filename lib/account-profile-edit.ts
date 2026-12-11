import { parsePhoneNumberFromString } from "libphonenumber-js/max";

export const profileNameLength = 150;
export const profilePhoneLength = 30;

type Contact = { fullName: string; phone?: string | null };
export type ProfilePatch = { fullName?: string; phone?: string | null };
export type ProfileField = "fullName" | "phone";
export type ProfileDraft = { original: Record<ProfileField, string>; values: Record<ProfileField, string> };

function contactValues(contact: Contact): Record<ProfileField, string> {
  return { fullName: contact.fullName.trim(), phone: contact.phone?.trim() ?? "" };
}

export function startProfileDraft(contact: Contact): ProfileDraft {
  const values = contactValues(contact);
  return { original: values, values };
}

export function editProfileField(draft: ProfileDraft, contact: Contact, field: ProfileField, value: string): ProfileDraft {
  const wasPristine = draft.values[field].trim() === draft.original[field];
  return {
    original: wasPristine ? { ...draft.original, [field]: contactValues(contact)[field] } : draft.original,
    values: { ...draft.values, [field]: value },
  };
}

export function applyLatestProfileFields(draft: ProfileDraft, contact: Contact, fields: ProfileField[]): ProfileDraft {
  const latest = contactValues(contact);
  const updates = Object.fromEntries(fields.map((field) => [field, latest[field]]));
  return { original: { ...draft.original, ...updates }, values: { ...draft.values, ...updates } };
}

export function reviewProfileDraft(draft: ProfileDraft, contact: Contact) {
  const latest = contactValues(contact);
  const values = { ...latest };
  const patch: ProfilePatch = {};
  const errors: Partial<Record<ProfileField, string>> = {};
  const conflicts: ProfileField[] = [];

  for (const field of ["fullName", "phone"] as const) {
    const input = draft.values[field];
    const value = input.trim();
    if (input !== draft.original[field]) values[field] = input;
    if (value === draft.original[field] || value === latest[field]) continue;
    if (latest[field] !== draft.original[field]) conflicts.push(field);
    if (field === "fullName") {
      if (!value || value.length > profileNameLength) errors.fullName = "Enter your full name, up to 150 characters.";
      patch.fullName = value;
    } else {
      const phone = value && value.length <= profilePhoneLength ? parsePhoneNumberFromString(value, "VN") : undefined;
      if (value && (phone?.country !== "VN" || !phone.isValid())) errors.phone = "Enter a valid Vietnamese phone number.";
      patch.phone = value || null;
    }
  }

  return { values, patch, errors, conflicts, dirty: Object.keys(patch).length > 0 };
}

export function accountMonogram(name: string) {
  return (name.trim().match(/\p{L}\p{M}*/u)?.[0] ?? "").toLocaleUpperCase();
}

export function profileSection(value: unknown) {
  return value === "details" || value === "security" ? value : "account";
}

export type ProfileSection = ReturnType<typeof profileSection>;
