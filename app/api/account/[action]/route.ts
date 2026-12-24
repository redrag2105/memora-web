import { z } from "zod";
import {
  accountEmailSchema as email, accountLoginPasswordSchema as password, accountNewPasswordSchema,
  accountRegistrationSchema, accountVerificationCodeSchema,
} from "../../../../lib/account-registration.ts";
import { getAccountConfig, type AccountConfig } from "../../../../server/account/config.ts";
import { readRecoveryCredential, recoveryCookie, recoveryIdPattern } from "../../../../server/account/recovery.ts";
import {
  accountProfileCookie, accountSessionCookie, hasAccountSessionCookies,
  readAccountProfileCookie, readAccountSessionCookie,
  type AccountSession,
} from "../../../../server/account/session.ts";
import { AccountUpstreamError, createAccountUpstream, type AccountUser } from "../../../../server/account/upstream.ts";

type Context = { params: Promise<{ action: string }> };

const emailBody = z.object({ email });
const loginBody = emailBody.extend({ password });
const fullName = z.string().trim().min(1).max(150);
const confirmBody = emailBody.extend({ otp: accountVerificationCodeSchema });
const resetBody = accountNewPasswordSchema.safeExtend({ requestId: z.string().regex(recoveryIdPattern) }).strict();
const accountId = z.string().min(1).max(128);
const settingsBody = z.discriminatedUnion("action", [
  z.object({ action: z.literal("profile"), body: z.strictObject({
    accountId, fullName: fullName.optional(), phone: z.string().trim().max(30).regex(/\d/).nullable().optional(),
  }).refine((form) => form.fullName !== undefined || form.phone !== undefined) }),
  z.object({ action: z.literal("password"), body: z.strictObject({
    accountId, currentPassword: password, password, confirmPassword: password,
  }).refine((form) => form.password === form.confirmPassword) }),
  z.object({ action: z.literal("disconnect-google"), body: z.strictObject({ accountId, currentPassword: password }) }),
  z.object({ action: z.literal("logout-all"), body: z.strictObject({ accountId }) }),
]);

const signedOut = { state: "signed-out" };
const needsRefresh = { state: "refresh-required" };
const noStore = { "Cache-Control": "private, no-store" };
const maxBodyLength = 4096;
const recoveryUnavailable = "This reset link is unavailable. Request a new one and open the latest email.";
const sessionEnded = "Your account session ended. Sign in again to continue with your account cart.";

function json(data: unknown, status = 200, ...cookies: string[]) {
  const headers = new Headers(noStore);
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return Response.json(data, { status, headers });
}

function error(message: string, status: number) {
  return json({ error: message }, status);
}

function requestOrigin(request: Request, config: AccountConfig) {
  return config.origin ?? new URL(request.url).origin;
}

function readSession(request: Request, config: AccountConfig) {
  return readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
}

function writeSession(request: Request, config: AccountConfig, session?: AccountSession) {
  return accountSessionCookie(requestOrigin(request, config), config.secret, session);
}

function writeProfile(request: Request, config: AccountConfig, session?: AccountSession, account?: AccountUser) {
  return accountProfileCookie(requestOrigin(request, config), config.secret, config.baseUrl, session, account);
}

function clearSession(request: Request, config: AccountConfig) {
  return [writeSession(request, config), writeProfile(request, config)] as const;
}

function profileResponse(request: Request, config: AccountConfig, session: AccountSession, account: AccountUser) {
  return json({ state: "signed-in", account }, 200, writeProfile(request, config, session, account));
}

function sessionResponse(
  request: Request,
  config: AccountConfig,
  result: { user: AccountUser; session: AccountSession },
) {
  return json({ state: "signed-in", account: result.user }, 200,
    writeSession(request, config, result.session), writeProfile(request, config, result.session, result.user));
}

async function readForm(request: Request) {
  const type = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json" || Number(request.headers.get("Content-Length")) > maxBodyLength) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let bytes = 0;
  let body = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBodyLength) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode()) as unknown;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

async function updateAccountSettings(
  request: Request,
  config: AccountConfig,
  upstream: ReturnType<typeof createAccountUpstream>,
  action: "profile" | "password" | "disconnect-google" | "logout-all",
) {
  const form = settingsBody.safeParse({ action, body: await readForm(request) });
  if (!form.success) {
    if (action === "disconnect-google") return error("Enter your current Memora password.", 400);
    return error(action === "profile" ? "Check your name or phone number." : action === "password"
      ? "Check your current password and enter matching new passwords."
      : "This account request could not be verified.", 400);
  }

  const session = readSession(request, config);
  if (!session) return json(signedOut, 200, ...clearSession(request, config));
  const current = await upstream.getMe(session).catch((cause: unknown) => {
    if (cause instanceof AccountUpstreamError && cause.status === 401) return null;
    throw cause;
  });
  if (!current) return json(needsRefresh);
  if (current.id !== form.data.body.accountId) return error("Your signed-in account changed. Check your session and try again.", 409);

  switch (form.data.action) {
    case "profile": {
      const account = await upstream.updateMe(session, form.data.body);
      if (account.id !== current.id) throw new AccountUpstreamError(502);
      return profileResponse(request, config, session, account);
    }
    case "password":
      await upstream.changePassword(session, form.data.body);
      break;
    case "disconnect-google": {
      const methodsChanged = "Your sign-in methods changed. Refresh the account page before continuing.";
      if (current.authProvider !== "HYBRID") return error(methodsChanged, 409);
      try {
        const account = await upstream.disconnectGoogle(session, form.data.body.currentPassword);
        if (account.id !== current.id || account.authProvider !== "LOCAL") throw new AccountUpstreamError(502);
        return profileResponse(request, config, session, account);
      } catch (cause) {
        const status = cause instanceof AccountUpstreamError ? cause.status : undefined;
        if (status === 409) return error(methodsChanged, 409);
        if (status === 401 || status === undefined || status >= 500) {
          // Check the current account once without replaying the DELETE.
          const latest = await upstream.getMe(session).catch((refreshError: unknown) => {
            if (refreshError instanceof AccountUpstreamError && refreshError.status === 401) return null;
            throw refreshError;
          });
          if (!latest) return error("We couldn't verify your current session. Sign in again and check your sign-in methods.", 401);
          if (latest.id === current.id && latest.authProvider === "LOCAL") return profileResponse(request, config, session, latest);
          if (latest.id !== current.id || latest.authProvider !== "HYBRID") return error(methodsChanged, 409);
          if (status === 401) return error("Check your current Memora password.", 400);
        }
        throw cause;
      }
    }
    case "logout-all":
      await upstream.logoutAll(session);
      break;
  }
  return json({ ...signedOut, completed: true }, 200, ...clearSession(request, config));
}

export async function GET(request: Request, { params }: Context) {
  const { action } = await params;
  if (action !== "session") return error("Account action not found.", 404);
  if (!hasAccountSessionCookies(request.headers.get("Cookie"))) return json(signedOut);
  const verify = new URL(request.url).searchParams.get("verify") === "1";
  const config = getAccountConfig();
  if (!config) return error("Account service is temporarily unavailable.", 503);
  const session = readSession(request, config);
  if (!session) return verify ? error(sessionEnded, 401) : json(signedOut);
  if (session.accessExpiresAt <= Date.now()) return json(needsRefresh);

  if (!verify) {
    // The profile is for presentation. Protected account resources validate the token at Gateway.
    const profile = readAccountProfileCookie(request.headers.get("Cookie"), session, config.secret, config.baseUrl);
    if (profile) return json({ state: "signed-in", account: profile });
  }
  try {
    const account = await createAccountUpstream(config).getMe(session);
    return profileResponse(request, config, session, account);
  } catch (cause) {
    if (cause instanceof AccountUpstreamError && cause.status === 401) return json(needsRefresh);
    return error("We could not check your account. Please try again.", 502);
  }
}

export async function POST(request: Request, { params }: Context) {
  const { action } = await params;
  const config = getAccountConfig();
  if (!config) return error("Account service is temporarily unavailable.", 503);
  if (request.headers.get("Origin") !== requestOrigin(request, config)) {
    return error("This account request could not be verified.", 403);
  }

  const upstream = createAccountUpstream(config);
  let checkoutRefresh = false;
  try {
    switch (action) {
      case "login": {
        const form = loginBody.safeParse(await readForm(request));
        if (!form.success) return error("Enter a valid email address and password.", 400);
        return sessionResponse(request, config, await upstream.login(form.data));
      }
      case "register": {
        const form = accountRegistrationSchema.safeParse(await readForm(request));
        if (!form.success) return error(form.error.issues[0].message, 400);
        return json(await upstream.register(form.data), 202);
      }
      case "confirm": {
        const form = confirmBody.safeParse(await readForm(request));
        if (!form.success) return error("Enter the six-digit verification code.", 400);
        return sessionResponse(request, config, await upstream.confirmRegistration(form.data));
      }
      case "resend": {
        const form = emailBody.safeParse(await readForm(request));
        if (!form.success) return error("Enter a valid email address.", 400);
        return json(await upstream.resendVerification(form.data));
      }
      case "forgot-password": {
        const form = z.strictObject({ email }).safeParse(await readForm(request));
        if (!form.success) return error("Enter a valid email address.", 400);
        await upstream.forgotPassword(form.data.email);
        return json({ accepted: true });
      }
      case "reset-password": {
        const form = resetBody.safeParse(await readForm(request));
        if (!form.success) return error("Enter matching passwords with at least 8 characters, an uppercase letter, a number and a special character.", 400);
        const { requestId, password, confirmPassword } = form.data;
        const recoveryCredential = readRecoveryCredential(request.headers.get("Cookie"), requestId, config.secret);
        if (!recoveryCredential) return error(recoveryUnavailable, 410);
        const clearRecovery = recoveryCookie("", requestOrigin(request, config).startsWith("https:"));
        try {
          await upstream.resetPassword({ recoveryCredential, password, confirmPassword });
        } catch (cause) {
          if (cause instanceof AccountUpstreamError) {
            if ([401, 403, 404, 410].includes(cause.status)) return json({ error: recoveryUnavailable }, 410, clearRecovery);
            if ([400, 422].includes(cause.status)) return error("The new password was not accepted. Check the password requirements and try again.", 400);
          }
          throw cause;
        }
        return json({ ...signedOut, completed: true }, 200, ...clearSession(request, config), clearRecovery);
      }
      case "profile":
      case "password":
      case "disconnect-google":
      case "logout-all":
        return await updateAccountSettings(request, config, upstream, action);
      case "connect-google": {
        const form = z.strictObject({ accountId, currentPassword: password }).safeParse(await readForm(request));
        if (!form.success) return error("Enter your current Memora password.", 400);
        const session = readSession(request, config);
        if (!session || session.accessExpiresAt <= Date.now()) return error("Check your session and sign in again if needed.", 401);
        const current = await upstream.getMe(session);
        if (current.id !== form.data.accountId || current.authProvider !== "LOCAL") {
          return error("Your sign-in methods or account changed. Refresh the account page before continuing.", 409);
        }
        try {
          const authorizationUrl = await upstream.connectGoogle(session, form.data.currentPassword);
          return json({ authorizationUrl });
        } catch (cause) {
          if (cause instanceof AccountUpstreamError && [400, 401].includes(cause.status)) {
            return error("Google could not be connected. Check your current Memora password and try again.", 400);
          }
          if (cause instanceof AccountUpstreamError && cause.status === 403) {
            return error("Google cannot be connected for this Memora account.", 403);
          }
          throw cause;
        }
      }
      case "refresh":
      case "logout": {
        const session = readSession(request, config);
        if (action === "refresh") {
          const recover = z.object({ recover: z.literal(true).optional(), checkout: z.literal(true).optional() }).safeParse(await readForm(request));
          checkoutRefresh = recover.data?.checkout === true;
          if (!session) return checkoutRefresh ? error(sessionEnded, 401) : json(signedOut, 200, ...clearSession(request, config));
          if (recover.data?.recover && session.accessExpiresAt > Date.now()) {
            try {
              // Another tab may have already renewed. Verify the current bearer before rotating again.
              return profileResponse(request, config, session, await upstream.getMe(session));
            } catch (cause) {
              if (!(cause instanceof AccountUpstreamError) || cause.status !== 401) throw cause;
            }
          }
          return sessionResponse(request, config, await upstream.refresh(session));
        }
        if (session) await upstream.logout(session);
        return json(signedOut, 200, ...clearSession(request, config));
      }
      default:
        return error("Account action not found.", 404);
    }
  } catch (cause) {
    if (cause instanceof AccountUpstreamError) {
      if ([401, 403].includes(cause.status) && (action === "refresh" || action === "logout")) {
        if (checkoutRefresh) return error(sessionEnded, 401);
        return json(signedOut, 200, ...clearSession(request, config));
      }
      if (cause.status === 429) return error("Too many attempts. Please wait before trying again.", 429);
      if (action === "password" && [400, 401, 403, 422].includes(cause.status)) {
        return error("Could not change your password. Check your current password and the new password requirements.", 400);
      }
      if (action === "profile" && [400, 422].includes(cause.status)) {
        return error("Check your name or use a valid Vietnamese phone number.", 400);
      }
      if (action === "disconnect-google") {
        return error("We couldn't confirm whether Google was disconnected. Refresh the account page to check.", 502);
      }
      if (action === "connect-google") {
        if (cause.status === 401) return error("Your session ended. Sign in again to connect Google.", 401);
        return error("Google could not be connected. Try again from your account.", 502);
      }
      if (action === "forgot-password" || action === "reset-password") {
        return error("Password recovery is temporarily unavailable. Please try again.", 502);
      }
      if (action === "profile" || action === "password" || action === "logout-all") {
        return error("The account service could not complete your request. Please try again.", 502);
      }
      if (cause.status >= 400 && cause.status < 500 && action !== "refresh" && action !== "logout") {
        if (action === "login") return cause.emailVerificationRequired
          ? json({ error: "Verify your email to finish setting up your account.", code: "email_verification_required" }, cause.status)
          : error("Your email or password is incorrect. Please try again.", cause.status);
        if (action === "confirm") return error("That code is incorrect or has expired. Check it or request a new one.", cause.status);
        return error("We could not send a verification code. Please check your details or try again later.", cause.status);
      }
    }
    return error("The account service could not complete your request. Please try again.", 502);
  }
}
