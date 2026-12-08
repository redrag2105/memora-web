import type { AccountConfig } from "./config.ts";
import { googleErrorCode, googleErrorPath, googleSuccessPath } from "../../lib/account-google.ts";
import {
  cookieMatchesPath, isAccountSessionCurrent, isCookieName, isCookiePath, isCookieValue,
  type AccountSession, type UpstreamCookie,
} from "./session.ts";

const day = 86_400_000;
const maxSessionLifetime = 7 * day;
const csrfCookieNames = new Set(["csrf", "csrf_token", "csrf-token", "csrftoken", "xsrf-token", "xsrf_token"]);
const refreshPaths = ["/auth/csrf", "/auth/refresh", "/auth/logout"] as const;
const gatewayGoogleCallback = "/auth/google/callback";

export type AccountUser = {
  id: string;
  email: string;
  fullName: string;
  emailVerifiedAt?: string;
  phone?: string;
  authProvider?: "LOCAL" | "GOOGLE" | "HYBRID";
};
type LoginInput = { email: string; password: string };
type RegisterInput = LoginInput & { fullName: string; confirmPassword: string; phone?: string };
type ChangePasswordInput = { currentPassword: string; password: string; confirmPassword: string };
type ResetPasswordInput = { recoveryCredential: string; password: string; confirmPassword: string };
type AuthResult = { user: AccountUser; session: AccountSession };
type AuthPath = typeof refreshPaths[number];

export class AccountUpstreamError extends Error {
  readonly status: number;

  constructor(status: number) {
    super("The account service could not complete this action.");
    this.name = "AccountUpstreamError";
    this.status = status;
  }
}

function obj(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function readUser(value: unknown): AccountUser {
  const user = obj(value);
  if (!user || typeof user.id !== "string" || !user.id || typeof user.email !== "string" || !user.email ||
    typeof user.fullName !== "string") throw new AccountUpstreamError(502);
  const { id, email, fullName, emailVerifiedAt, phone, authProvider } = user;
  return { id, email, fullName, ...(typeof emailVerifiedAt === "string" && { emailVerifiedAt }),
    ...((authProvider === "LOCAL" || authProvider === "GOOGLE" || authProvider === "HYBRID") && { authProvider }),
    ...(typeof phone === "string" && phone.trim().length > 0 && phone.length <= 30 && { phone }) };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new AccountUpstreamError(502);
  }
}

async function unwrap(response: Response) {
  const body = obj(await readJson(response));
  if (!body || !Object.hasOwn(body, "data")) throw new AccountUpstreamError(502);
  return body.data;
}

function parseCookie(raw: string, requestUrl: URL, now: number) {
  const [pair, ...directives] = raw.split(";");
  const equal = pair.indexOf("=");
  const name = pair.slice(0, equal).trim();
  const value = pair.slice(equal + 1).trim();
  if (equal < 1 || !isCookieName(name) || (value !== "" && !isCookieValue(value))) return;
  const attributes = new Map(directives.map((directive) => {
    const equal = directive.indexOf("=");
    const name = (equal < 0 ? directive : directive.slice(0, equal)).trim().toLowerCase();
    return [name, equal < 0 ? "" : directive.slice(equal + 1).trim()];
  }));
  const domain = attributes.get("domain")?.replace(/^\./, "").toLowerCase();
  if (domain && requestUrl.hostname !== domain && !requestUrl.hostname.endsWith("." + domain)) return;
  if (attributes.has("secure") && requestUrl.protocol !== "https:") return;
  const configuredPath = attributes.get("path");
  const defaultPath = requestUrl.pathname.slice(0, requestUrl.pathname.lastIndexOf("/")) || "/";
  const path = isCookiePath(configuredPath) ? configuredPath : defaultPath;
  const maxAge = attributes.get("max-age") ?? "";
  const expires = /^-?\d+$/.test(maxAge)
    ? now + Math.min(maxSessionLifetime, Number(maxAge) * 1000)
    : Date.parse(attributes.get("expires") ?? "");
  return { name, value, path, httpOnly: attributes.has("httponly"),
    ...(Number.isFinite(expires) && { expiresAt: Math.min(expires, now + maxSessionLifetime) }) };
}

function activeJar(cookies: UpstreamCookie[], now: number) {
  return cookies.filter(({ expiresAt }) => expiresAt === undefined || expiresAt > now);
}

function cookiesForPath(cookies: UpstreamCookie[], url: URL, now: number) {
  return activeJar(cookies, now).filter(({ path }) => cookieMatchesPath(path, url.pathname))
    .sort((first, second) => second.path.length - first.path.length);
}

export function createAccountUpstream(config: AccountConfig, fetcher: typeof fetch = fetch, clock: () => number = Date.now) {
  const base = config.baseUrl.replace(/\/+$/, "");
  const url = (path: string) => new URL(base + path);

  function mergeCookies(cookies: UpstreamCookie[], response: Response, requestUrl: URL) {
    const now = clock();
    const jar = new Map(activeJar(cookies, now).map((cookie) => [`${cookie.name}\t${cookie.path}`, cookie]));
    for (const raw of response.headers.getSetCookie()) {
      const cookie = parseCookie(raw, requestUrl, now);
      if (!cookie || !refreshPaths.some((path) => cookieMatchesPath(cookie.path, url(path).pathname))) continue;
      const key = `${cookie.name}\t${cookie.path}`;
      if (cookie.value === "" || (cookie.expiresAt !== undefined && cookie.expiresAt <= now)) jar.delete(key);
      else jar.set(key, cookie);
    }
    return [...jar.values()];
  }

  async function send(path: string, init: {
    body?: unknown;
    cookies?: UpstreamCookie[];
    csrf?: string;
    bearer?: string;
    method?: "POST" | "PATCH" | "DELETE";
  } = {}) {
    const { body, cookies, csrf, bearer, method = body !== undefined || csrf ? "POST" : "GET" } = init;
    const requestUrl = url(path);
    const headers = new Headers({ Accept: "application/json" });
    if (body !== undefined) headers.set("Content-Type", "application/json");
    if (cookies) {
      const scoped = cookiesForPath(cookies, requestUrl, clock());
      if (scoped.length) headers.set("Cookie", scoped.map(({ name, value }) => `${name}=${value}`).join("; "));
    }
    if (csrf) headers.set("X-CSRF-Token", csrf);
    if (bearer) headers.set("Authorization", `Bearer ${bearer}`);
    let response: Response;
    try {
      response = await fetcher(requestUrl.href, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
        redirect: "manual",
        credentials: "omit",
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new AccountUpstreamError(502);
    }
    if (!response.ok) throw new AccountUpstreamError(response.status >= 400 && response.status < 500 ? response.status : 502);
    return response;
  }

  async function readSession(path: string, response: Response, existing: UpstreamCookie[] = []): Promise<AuthResult> {
    const data = obj(await unwrap(response));
    if (!data || !isCookieValue(data.accessToken) || data.tokenType !== "Bearer" ||
      typeof data.expiresInSeconds !== "number" || !Number.isSafeInteger(data.expiresInSeconds) ||
      data.expiresInSeconds <= 0 || data.expiresInSeconds > day / 1000) throw new AccountUpstreamError(502);
    const now = clock();
    const cookies = mergeCookies(existing, response, url(path));
    const refresh = cookiesForPath(cookies, url("/auth/refresh"), now).filter(({ httpOnly }) => httpOnly);
    if (!refresh.length) throw new AccountUpstreamError(502);
    const expiresAt = Math.max(...refresh.map(({ expiresAt }) => Math.min(expiresAt ?? now + maxSessionLifetime, now + maxSessionLifetime)));
    return { user: readUser(data.user), session: { accessToken: data.accessToken, accessExpiresAt: now + 1000 * data.expiresInSeconds, expiresAt, cookies } };
  }

  async function csrfFor(existing: UpstreamCookie[], target: Exclude<AuthPath, "/auth/csrf">) {
    if (!cookiesForPath(existing, url(target), clock()).some(({ httpOnly }) => httpOnly)) throw new AccountUpstreamError(401);
    const response = await send("/auth/csrf", { cookies: existing });
    const cookies = mergeCookies(existing, response, url("/auth/csrf"));
    const available = cookiesForPath(cookies, url(target), clock());
    if (!available.some(({ httpOnly }) => httpOnly)) throw new AccountUpstreamError(401);
    const header = response.headers.get("x-csrf-token");
    const body = header ? undefined : obj(await response.json().catch(() => undefined));
    const explicit = header ?? body?.csrfToken ?? obj(body?.data)?.csrfToken;
    const candidates = available.filter(({ name, httpOnly }) => !httpOnly && csrfCookieNames.has(name.toLowerCase()));
    const token = explicit ?? (candidates.length === 1 ? candidates[0].value : undefined);
    if (!isCookieValue(token) || !available.some(({ value, httpOnly }) => !httpOnly && value === token)) {
      throw new AccountUpstreamError(502);
    }
    return { cookies, csrf: token };
  }

  function accessToken(session: AccountSession) {
    const now = clock();
    if (!isAccountSessionCurrent(session, now) || session.accessExpiresAt <= now) throw new AccountUpstreamError(401);
    return session.accessToken;
  }

  async function refreshWithCookies(cookies: UpstreamCookie[]) {
    const path = "/auth/refresh";
    const proof = await csrfFor(cookies, path);
    return readSession(path, await send(path, proof), proof.cookies);
  }

  function googleGet(requestUrl: URL, cookie?: string) {
    return fetcher(requestUrl.href, {
      headers: cookie ? { Cookie: cookie } : undefined,
      cache: "no-store", redirect: "manual", credentials: "omit", signal: AbortSignal.timeout(10_000),
    });
  }

  return {
    async beginGoogle(callbackUrl: string) {
      const requestUrl = url("/auth/google");
      const response = await googleGet(requestUrl);
      if (response.status !== 302) throw new AccountUpstreamError(502);
      const location = new URL(response.headers.get("Location") ?? "");
      const [state] = location.searchParams.getAll("state");
      if (location.origin !== "https://accounts.google.com" || location.pathname !== "/o/oauth2/v2/auth" ||
          location.username || location.password || location.hash ||
          location.searchParams.getAll("state").length !== 1 || !state || state.length > 512 ||
          location.searchParams.getAll("redirect_uri").length !== 1 ||
          location.searchParams.get("redirect_uri") !== callbackUrl) throw new AccountUpstreamError(502);
      const cookies = response.headers.getSetCookie().flatMap((header) => {
        const cookie = parseCookie(header, requestUrl, clock());
        return cookie?.httpOnly && cookie.value && cookieMatchesPath(cookie.path, url(gatewayGoogleCallback).pathname) &&
          (cookie.expiresAt === undefined || cookie.expiresAt > clock()) ? [`${cookie.name}=${cookie.value}`] : [];
      });
      if (!cookies.length) throw new AccountUpstreamError(502);
      return { location: location.href, state, cookie: cookies.join("; ") };
    },
    async finishGoogle(state: string, code: string, cookie: string, origin: string) {
      const requestUrl = url(gatewayGoogleCallback);
      requestUrl.search = new URLSearchParams({ state, code }).toString();
      const response = await googleGet(requestUrl, cookie);
      if (response.status !== 302) throw new AccountUpstreamError(502);
      const location = new URL(response.headers.get("Location") ?? "");
      if (location.origin !== origin || location.username || location.password || location.hash) throw new AccountUpstreamError(502);
      if (location.pathname === googleErrorPath) {
        return { location: googleErrorPath + "?" + new URLSearchParams({ error: googleErrorCode(location.searchParams.get("error")) }) };
      }
      if (location.pathname !== googleSuccessPath || location.search) throw new AccountUpstreamError(502);
      const { session } = await refreshWithCookies(mergeCookies([], response, requestUrl));
      return { location: googleSuccessPath, session };
    },
    async register({ email, password, confirmPassword, fullName, phone }: RegisterInput) {
      const response = await send("/auth/register", { body: { email, password, confirmPassword, fullName, phone } });
      const expiresInSeconds = obj(await unwrap(response))?.expiresInSeconds;
      if (typeof expiresInSeconds !== "number" || !Number.isSafeInteger(expiresInSeconds) || expiresInSeconds <= 0) {
        throw new AccountUpstreamError(502);
      }
      return { expiresInSeconds };
    },
    async resendVerification({ email }: { email: string }) {
      const response = await send("/auth/resend-verification", { body: { email } });
      const alreadyVerified = obj(await unwrap(response))?.alreadyVerified;
      if (typeof alreadyVerified !== "boolean") throw new AccountUpstreamError(502);
      return { alreadyVerified };
    },
    async confirmRegistration({ email, otp }: { email: string; otp: string }) {
      const path = "/auth/register/confirm";
      return readSession(path, await send(path, { body: { email, otp } }));
    },
    async login({ email, password }: LoginInput) {
      const path = "/auth/login";
      return readSession(path, await send(path, { body: { email, password } }));
    },
    async getMe(session: AccountSession) {
      return readUser(await unwrap(await send("/me", { bearer: accessToken(session) })));
    },
    async updateMe(session: AccountSession, { fullName, phone }: { fullName?: string; phone?: string | null }) {
      return readUser(await unwrap(await send("/me", { method: "PATCH", bearer: accessToken(session), body: { fullName, phone } })));
    },
    async changePassword(session: AccountSession, { currentPassword, password, confirmPassword }: ChangePasswordInput) {
      const response = await send("/auth/password/change", {
        bearer: accessToken(session),
        body: { currentPassword, password, confirmPassword },
      });
      if (response.status !== 200 && response.status !== 204) throw new AccountUpstreamError(502);
    },
    async disconnectGoogle(session: AccountSession, password: string) {
      const response = await send("/auth/google/link", {
        method: "DELETE", bearer: accessToken(session), body: { password },
      });
      return readUser(await unwrap(response));
    },
    async forgotPassword(email: string) {
      const response = await send("/auth/password/forgot", { body: { email } });
      if (obj(await unwrap(response))?.accepted !== true) throw new AccountUpstreamError(502);
    },
    async resetPassword({ recoveryCredential, password, confirmPassword }: ResetPasswordInput) {
      const response = await send("/auth/password/reset", { body: { recoveryCredential, password, confirmPassword } });
      if (response.status !== 204 && (response.status !== 200 || await unwrap(response) !== null)) throw new AccountUpstreamError(502);
    },
    async refresh(session: AccountSession) {
      if (!isAccountSessionCurrent(session, clock())) throw new AccountUpstreamError(401);
      return refreshWithCookies(session.cookies);
    },
    async logout(session: AccountSession) {
      const path = "/auth/logout";
      if (!isAccountSessionCurrent(session, clock())) throw new AccountUpstreamError(401);
      await send(path, await csrfFor(session.cookies, path));
    },
    async logoutAll(session: AccountSession) {
      const response = await send("/auth/logout-all", { method: "POST", bearer: accessToken(session) });
      if (response.status !== 200 && response.status !== 204) throw new AccountUpstreamError(502);
    },
  };
}
