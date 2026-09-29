export type PrototypeCustomerSession = {
  email: string;
  signedInAt: string;
};

const SESSION_COOKIE = "bioring_prototype_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;
export const PROTOTYPE_SESSION_UPDATED_EVENT = "bioring:session-updated";

export function getPrototypeCustomerSession(): PrototypeCustomerSession | null {
  if (typeof document === "undefined") return null;
  const entry = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
  if (!entry) return null;

  try {
    const parsed = JSON.parse(
      decodeURIComponent(entry.slice(entry.indexOf("=") + 1)),
    ) as PrototypeCustomerSession;
    return parsed?.email ? parsed : null;
  } catch {
    return null;
  }
}

export function signInPrototypeCustomer(
  email: string,
  password: string,
): PrototypeCustomerSession {
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
    throw new Error("Enter a valid email address.");
  }
  if (!password.trim()) {
    throw new Error("Enter your password.");
  }

  const session = {
    email: normalizedEmail,
    signedInAt: new Date().toISOString(),
  } satisfies PrototypeCustomerSession;
  document.cookie = `${SESSION_COOKIE}=${encodeURIComponent(JSON.stringify(session))}; Path=/; Max-Age=${SESSION_MAX_AGE}; SameSite=Lax`;

  if (!getPrototypeCustomerSession()) {
    throw new Error(
      "Login could not be saved. Please enable cookies and try again.",
    );
  }
  window.dispatchEvent(new Event(PROTOTYPE_SESSION_UPDATED_EVENT));
  return session;
}
