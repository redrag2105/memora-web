import { z } from "zod";
import { googleAuthorizationUrl } from "./account-google.ts";

const signedOutSchema = z.object({ state: z.literal("signed-out") });
const refreshRequiredSchema = z.object({ state: z.literal("refresh-required") });
const signedInSchema = z.object({
  state: z.literal("signed-in"),
  account: z.object({
    id: z.string(),
    email: z.string(),
    fullName: z.string(),
    phone: z.string().max(30).optional(),
    emailVerifiedAt: z.string().optional(),
    authProvider: z.enum(["LOCAL", "GOOGLE", "HYBRID"]).optional(),
  }),
});
const sessionSchema = z.discriminatedUnion("state", [signedOutSchema, refreshRequiredSchema, signedInSchema]);
const settledSessionSchema = z.discriminatedUnion("state", [signedOutSchema, signedInSchema]);
const settingsSchema = z.discriminatedUnion("state", [
  signedOutSchema.extend({ completed: z.literal(true).optional() }), refreshRequiredSchema, signedInSchema,
]);
const emailCodeSchema = z.object({
  expiresInSeconds: z.number().int().nonnegative().optional(),
  alreadyVerified: z.boolean().optional(),
});
const recoveryAcceptedSchema = z.object({ accepted: z.literal(true) });
const recoveryCompletedSchema = signedOutSchema.extend({ completed: z.literal(true) });

type AccountSession = z.infer<typeof sessionSchema>;
export type SettledAccountSession = z.infer<typeof settledSessionSchema>;
type AccountSettingsSession = Exclude<z.infer<typeof settingsSchema>, { state: "refresh-required" }>;
type SessionLock = <T>(task: () => Promise<T>) => Promise<T>;

let inTabQueue = Promise.resolve();
let sessionChannel: BroadcastChannel | null = null;
let pendingRecovery: Promise<SettledAccountSession> | undefined;
let pendingSession: Promise<SettledAccountSession> | undefined;
let sessionPreview: { value: SettledAccountSession; expiresAt: number } | undefined;
let sessionRevision = 0;

export const accountSessionChanged = "session-changed";

export function getAccountSessionChannel() {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  if (!sessionChannel) {
    sessionChannel = new BroadcastChannel("memora-account-session");
    sessionChannel.addEventListener("message", ({ data }) => {
      if (data === accountSessionChanged) invalidateSessionPreview();
    });
  }
  return sessionChannel;
}

function invalidateSessionPreview() {
  sessionRevision++;
  pendingSession = undefined;
  sessionPreview = undefined;
}

function rememberSessionPreview(value: SettledAccountSession) {
  if (typeof window !== "undefined") sessionPreview = { value, expiresAt: Date.now() + 30_000 };
}

export function readAccountSessionPreview() {
  return sessionPreview && sessionPreview.expiresAt > Date.now() ? sessionPreview.value : undefined;
}

function readPresentationSession(): Promise<SettledAccountSession> {
  getAccountSessionChannel();
  const revision = sessionRevision;
  pendingSession ??= resolveAccountSession(
    () => requestAccount("session", sessionSchema),
    () => requestAccount("refresh", settledSessionSchema, {}),
    withAccountSessionLock,
  ).then((session) => {
    if (revision !== sessionRevision) return readPresentationSession();
    rememberSessionPreview(session);
    return session;
  }).finally(() => { if (revision === sessionRevision) pendingSession = undefined; });
  return pendingSession;
}

async function notifyAccountSessionChange<T>(request: Promise<T>): Promise<T> {
  const result = await request;
  invalidateSessionPreview();
  const session = settledSessionSchema.safeParse(result);
  if (session.success) rememberSessionPreview(session.data);
  getAccountSessionChannel()?.postMessage(accountSessionChanged);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(accountSessionChanged));
  return result;
}

export async function withAccountSessionLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks) {
    return await navigator.locks.request("memora-account-session", task);
  }
  const result = inTabQueue.then(task);
  inTabQueue = result.then(() => undefined, () => undefined);
  return result;
}

export async function resolveAccountSession(
  read: () => Promise<AccountSession>,
  refresh: () => Promise<SettledAccountSession>,
  lock: SessionLock,
): Promise<SettledAccountSession> {
  const initial = await read();
  if (initial.state !== "refresh-required") return initial;
  return lock(async () => {
    const current = await read();
    return current.state === "refresh-required" ? refresh() : current;
  });
}

const unavailable = "The account service is temporarily unavailable. Please try again.";
type SettingsAction = "profile" | "password" | "disconnect-google" | "logout-all";

export class AccountRequestError extends Error {
  readonly status: number;
  readonly code?: "email_verification_required";

  constructor(message: string, status: number, code?: "email_verification_required") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function requestAccount<T>(
  action: "session" | "session?verify=1" | "login" | "register" | "confirm" | "resend" | "refresh" | "logout" | "forgot-password" | "reset-password" | "connect-google" | SettingsAction,
  schema: z.ZodType<T>,
  body?: object,
): Promise<T> {
  const response = await fetch(`/api/account/${action}`, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => { throw new Error(unavailable); });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const failure = z.object({ error: z.string().min(1), code: z.unknown().optional() }).safeParse(payload);
    const code = action === "login" && response.status === 401 && failure.success && failure.data.code === "email_verification_required"
      ? "email_verification_required" : undefined;
    throw new AccountRequestError(failure.success ? failure.data.error : unavailable, response.status, code);
  }
  const result = schema.safeParse(payload);
  if (!result.success) throw new Error(unavailable);
  return result.data;
}

export function withCurrentAccountSession<T>(task: (session: SettledAccountSession) => Promise<T>) {
  return withAccountSessionLock(async () => {
    const current = await requestAccount("session?verify=1", sessionSchema);
    const session = current.state === "refresh-required"
      ? await requestAccount("refresh", signedInSchema, { checkout: true })
      : current;
    return task(session);
  });
}

export function recoverCheckoutAccountSession() {
  return withAccountSessionLock(() => requestAccount("refresh", signedInSchema, { recover: true, checkout: true }));
}

type LoginBody = { email: string; password: string };
type RegisterBody = LoginBody & { fullName: string; confirmPassword: string };

async function submitSettings(
  action: SettingsAction, body: { accountId: string } & Record<string, string | null | undefined>,
): Promise<AccountSettingsSession> {
  return withAccountSessionLock(async () => {
    const result = await requestAccount(action, settingsSchema, body);
    if (result.state !== "refresh-required") return result;

    // A refresh-required response is sent before the upstream mutation runs.
    const refreshed = await requestAccount("refresh", settledSessionSchema, {});
    if (refreshed.state === "signed-out") return refreshed;
    if (refreshed.account.id !== body.accountId) throw new Error("Your signed-in account changed. Try again from your account page.");

    const retried = await requestAccount(action, settingsSchema, body);
    if (retried.state === "refresh-required") throw new Error(unavailable);
    return retried;
  });
}

export const accountClient = {
  session: readPresentationSession,
  recoverSession: () => {
    pendingRecovery ??= withAccountSessionLock(() => requestAccount("refresh", settledSessionSchema, { recover: true }))
      .then((session) => {
        invalidateSessionPreview();
        rememberSessionPreview(session);
        return session;
      })
      .finally(() => { pendingRecovery = undefined; });
    return pendingRecovery;
  },
  login: (body: LoginBody) =>
    withAccountSessionLock(() => notifyAccountSessionChange(requestAccount("login", signedInSchema, body))),
  register: (body: RegisterBody) =>
    withAccountSessionLock(() => requestAccount("register", emailCodeSchema, body)),
  confirm: (body: { email: string; otp: string }) =>
    withAccountSessionLock(() => notifyAccountSessionChange(requestAccount("confirm", signedInSchema, body))),
  resend: (body: { email: string }) =>
    withAccountSessionLock(() => requestAccount("resend", emailCodeSchema, body)),
  logout: () =>
    withAccountSessionLock(() => notifyAccountSessionChange(requestAccount("logout", signedOutSchema, {}))),
  updateProfile: (body: { accountId: string; fullName?: string; phone?: string | null }) =>
    notifyAccountSessionChange(submitSettings("profile", body)),
  changePassword: (body: { accountId: string; currentPassword: string; password: string; confirmPassword: string }) =>
    notifyAccountSessionChange(submitSettings("password", body)),
  disconnectGoogle: (body: { accountId: string; currentPassword: string }) =>
    notifyAccountSessionChange(submitSettings("disconnect-google", body)),
  connectGoogle: (body: { accountId: string; currentPassword: string }) =>
    withCurrentAccountSession((current) => {
      if (current.state !== "signed-in" || current.account.id !== body.accountId) {
        throw new Error("The signed-in account changed. Check your account before continuing.");
      }
      return requestAccount("connect-google", z.object({ authorizationUrl: z.string().refine(googleAuthorizationUrl) }), body);
    }),
  logoutAll: (accountId: string) => notifyAccountSessionChange(submitSettings("logout-all", { accountId })),
  forgotPassword: (email: string) => requestAccount("forgot-password", recoveryAcceptedSchema, { email }),
  resetPassword: (body: { requestId: string; password: string; confirmPassword: string }) =>
    withAccountSessionLock(() => notifyAccountSessionChange(requestAccount("reset-password", recoveryCompletedSchema, body))),
};
