import { expect, test, type Page } from "@playwright/test";

const origin = process.env.MEMORA_UI_ORIGIN ?? "http://localhost:5176";
const email = "customer@example.test";
const password = "Memora-2026!";
const requestId = "qa_fixture_value";
const signedOut = { state: "signed-out" };
const signedIn = { state: "signed-in", account: { id: "test-customer", email, fullName: "Nguyễn Thị Hương" } };
const selection = "/checkout?ring=3640570a-bc02-4e8a-a662-000000000001";
const profile = `/profile?${new URLSearchParams({ next: selection })}`;

test.describe.configure({ timeout: 90_000 });

function heading(page: Page, name: string) {
  return page.getByRole("heading", { name, exact: true });
}

async function open(page: Page, path: string, title: string) {
  await page.goto(`${origin}${path}`, { waitUntil: "domcontentloaded", timeout: 75_000 });
  await expect(heading(page, title)).toBeVisible({ timeout: 15_000 });
}

test.beforeEach(async ({ page }) => {
  await page.route(/\/api\/account\/session(?:\?|$)/, (route) => route.fulfill({ json: signedOut }));
});

test("sign-in keeps the checkout destination, validates fields and submits credentials once", async ({ page }) => {
  let submitted = 0;
  await page.route("**/api/account/login", async (route) => {
    submitted++;
    expect(route.request().postDataJSON()).toEqual({ email, password: " oldpassword " });
    if (submitted === 1) return route.fulfill({ status: 401, json: { error: "Your email or password is incorrect. Please try again." } });
    await new Promise((done) => setTimeout(done, 350));
    return route.fulfill({ json: signedIn });
  });
  await page.route(`${origin}${selection}`, (route) => route.fulfill({ body: "QA checkout destination", contentType: "text/plain" }));

  await open(page, profile, "Welcome back.");
  const address = page.getByLabel("Email address");
  const secret = page.getByLabel("Password", { exact: true });
  const signIn = page.getByRole("button", { name: "Sign in", exact: true });
  await expect(page.getByRole("link", { name: "Back to checkout" })).toHaveAttribute("href", selection);
  await signIn.click();
  await expect(address).toBeFocused();
  await expect(address).toHaveAttribute("aria-invalid", "true");
  await address.fill("invalid");
  await expect(page.getByText(/Enter a valid email address/)).toBeVisible();
  await address.fill(email);
  await expect(address).not.toHaveAttribute("aria-invalid");
  await secret.fill(" oldpassword ");
  await page.getByRole("button", { name: "Show password", exact: true }).click();
  await expect(secret).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password", exact: true }).press("Space");
  await expect(secret).toHaveAttribute("type", "password");
  await secret.press("Enter");
  await expect(page.locator("main").getByRole("alert")).toContainText("Your email or password is incorrect.");
  await expect(address).toHaveValue(email);
  await secret.press("Enter");
  await expect(page.getByRole("button", { name: "Signing in…" })).toBeDisabled();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`${origin}${selection}`);
  expect(submitted).toBe(2);
});

test("registration, resend and verification retain the email and require a confirmed session", async ({ page }) => {
  let registerCalls = 0;
  let confirmCalls = 0;
  let resendCalls = 0;
  await page.route("**/api/account/register", (route) => {
    registerCalls++;
    expect(route.request().postDataJSON()).toEqual({ fullName: "Nguyễn Thị Hương", email, password, confirmPassword: password });
    return route.fulfill({ status: 202, json: { expiresInSeconds: 600 } });
  });
  await page.route("**/api/account/resend", (route) => {
    expect(route.request().postDataJSON()).toEqual({ email });
    return ++resendCalls === 1 ? route.fulfill({ status: 429, json: { error: "Too many attempts. Please wait before trying again." } })
      : route.fulfill({ json: { alreadyVerified: false } });
  });
  await page.route("**/api/account/confirm", (route) => {
    confirmCalls++;
    if (confirmCalls === 1) return route.fulfill({ status: 400, json: { error: "That code could not be verified. Check it or request a new one." } });
    if (confirmCalls === 2) return route.fulfill({ status: 410, json: { error: "That code could not be verified. Check it or request a new one." } });
    expect(route.request().postDataJSON()).toEqual({ email, otp: "012345" });
    return route.fulfill({ json: signedIn });
  });

  await open(page, "/profile", "Welcome back.");
  const originalImage = await page.locator("main aside img").getAttribute("src");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(heading(page, "Make it yours.")).toBeFocused();
  await expect(page.locator("main aside img")).toHaveAttribute("src", originalImage ?? "");
  await page.goBack();
  await expect(heading(page, "Welcome back.")).toBeVisible();
  await page.goForward();
  await expect(heading(page, "Make it yours.")).toBeVisible();
  await expect(page.getByLabel("Email address")).toHaveValue(email);
  await page.getByLabel("Full name").fill(" Nguyễn Thị Hương ");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await expect(page.getByText("A special character (met)")).toBeVisible();
  const confirmation = page.getByLabel("Confirm password", { exact: true });
  await confirmation.fill("Different1!");
  await confirmation.press("Tab");
  await expect(page.getByText("Your passwords do not match.")).toBeVisible();
  await confirmation.fill(password);
  await expect(confirmation).not.toHaveAttribute("aria-invalid");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(heading(page, "Verify your email.")).toBeFocused();
  await expect(page.getByLabel("Email address")).toHaveValue(email);
  await expect(page.getByLabel("Email address")).toHaveAttribute("readonly");
  const otp = page.getByLabel("Verification code");
  await expect(otp).toHaveAttribute("autocomplete", "one-time-code");
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(otp).toBeFocused();
  await otp.fill("123456");
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page.getByText(/That code could not be verified/)).toBeVisible();
  await otp.fill("123457");
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page.getByText(/That code has expired/)).toBeVisible();
  await page.getByRole("button", { name: "Resend code" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Too many attempts");
  await page.getByRole("button", { name: "Resend code" }).click();
  await expect(page.getByText("A new code was sent. Check your email.")).toBeVisible();
  await otp.fill("012345");
  expect(confirmCalls).toBe(2);
  await otp.press("Enter");
  await expect(heading(page, "My Memora")).toBeVisible();
  expect({ registerCalls, confirmCalls, resendCalls }).toEqual({ registerCalls: 1, confirmCalls: 3, resendCalls: 2 });
});

test("unfinished verification accepts an email and handles already verified accounts", async ({ page }) => {
  await page.route("**/api/account/resend", (route) => route.fulfill({ json: { alreadyVerified: true } }));
  await open(page, "/profile", "Welcome back.");
  await page.getByRole("button", { name: "Need to verify your email?" }).click();
  await expect(page.getByLabel("Email address")).toBeEditable();
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Resend code" }).click();
  await expect(heading(page, "Welcome back.")).toBeFocused();
  await expect(page.getByText(/This email is already verified/)).toBeVisible();
});

test("password recovery prefills email, handles a network failure and preserves the validated return target", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/account/forgot-password", (route) => {
    expect(route.request().postDataJSON()).toEqual({ email });
    return ++attempts === 1 ? route.abort("failed") : route.fulfill({ status: 202, json: { accepted: true } });
  });
  await open(page, profile, "Welcome back.");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(heading(page, "Forgot your password?")).toBeVisible();
  await expect(page.getByLabel("Email address")).toHaveValue(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText(/try again/i);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(heading(page, "Check your email.")).toBeFocused();
  await expect(page.getByText(/If an account can be recovered/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", profile);
});

test("reset link opening consumes the fragment and handles mismatch, unavailable links and success", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/account/reset-password", (route) => {
    expect(route.request().postDataJSON()).toEqual({ requestId, password, confirmPassword: password });
    return ++attempts === 1 ? route.fulfill({ status: 410, json: { error: "Unavailable" } })
      : route.fulfill({ json: { state: "signed-out", completed: true } });
  });
  await open(page, "/account/reset-password#request=invalid", "Reset link unavailable.");
  await expect(page.getByRole("link", { name: "Request a new reset link" })).toHaveAttribute("href", "/forgot-password");
  for (const title of ["Reset link unavailable.", "Password reset."]) {
    await open(page, `/account/reset-password#request=${requestId}`, "Set a new password.");
    await expect(page).toHaveURL(`${origin}/account/reset-password`);
    await page.getByLabel("New password", { exact: true }).fill(password);
    const confirmation = page.getByLabel("Confirm new password", { exact: true });
    await confirmation.fill("Different1!");
    await page.getByRole("button", { name: "Reset password" }).click();
    await expect(confirmation).toBeFocused();
    await confirmation.fill(password);
    await page.getByRole("button", { name: "Reset password" }).click();
    await expect(heading(page, title)).toBeFocused();
  }
  await expect(page.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/profile");
  await page.getByRole("link", { name: "Back to sign in" }).click();
  await expect(heading(page, "Welcome back.")).toBeVisible();
  await expect(page.getByText("Your password has been reset. Sign in with your new password.")).toBeVisible();
  await page.reload();
  await expect(heading(page, "Welcome back.")).toBeVisible();
  await expect(page.getByText("Your password has been reset. Sign in with your new password.")).toHaveCount(0);
});

test("Google retains the existing start POST and presents cancellation and password-linking routes", async ({ page }) => {
  await page.route("**/api/account/google/start*", (route) => {
    expect(route.request().method()).toBe("POST");
    expect(new URL(route.request().url()).searchParams.get("next")).toBe(selection);
    return route.fulfill({ status: 303, headers: { location: `/auth/error?${new URLSearchParams({ error: "google_cancelled", next: selection })}` } });
  });
  await open(page, profile, "Welcome back.");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(heading(page, "Google sign-in cancelled.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", profile);
  await open(page, `/auth/error?${new URLSearchParams({ error: "email_already_registered", next: selection })}`, "Sign in with your password.");
  await page.getByRole("link", { name: "Sign in with password" }).click();
  await expect(heading(page, "Welcome back.")).toBeVisible();
  await expect(page.getByText(/You can connect Google once you’re signed in/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
  await open(page, "/auth/error?error=google_unavailable", "Google sign-in is unavailable.");
  await expect(page.locator("main").getByRole("alert")).toContainText("Google sign-in is temporarily unavailable");
});

test("verified credential failure can resume confirmation and paste a code with a leading zero", async ({ page, context }) => {
  let verifies = 0;
  await page.route("**/api/account/login", (route) => route.fulfill({ status: 401, json: {
    error: "Verify your email to finish setting up your account.", code: "email_verification_required",
  } }));
  await page.route("**/api/account/confirm", (route) => {
    verifies++;
    expect(route.request().postDataJSON()).toEqual({ email, otp: "012345" });
    return route.fulfill({ json: signedIn });
  });
  await open(page, "/profile", "Welcome back.");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "Verify your email", exact: true }).click();
  await expect(heading(page, "Verify your email.")).toBeFocused();
  await expect(page.getByLabel("Email address")).toHaveValue(email);
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  await page.evaluate(() => navigator.clipboard.writeText("012345"));
  const code = page.getByLabel("Verification code");
  await code.focus();
  await code.press("ControlOrMeta+v");
  await expect(code).toHaveValue("012345");
  await code.press("Backspace");
  await expect(code).toHaveValue("01234");
  await code.press("5");
  expect(verifies).toBe(0);
  await code.press("Enter");
  await expect(heading(page, "My Memora")).toBeVisible();
  expect(verifies).toBe(1);
});

test("Google linking checks the current password and offers the existing provider link", async ({ page }) => {
  const authorizationUrl = "https://accounts.google.com/o/oauth2/v2/auth?state=linking-ui-fixture";
  await page.route("**/api/account/login", (route) => route.fulfill({ json: { ...signedIn, account: { ...signedIn.account, authProvider: "LOCAL" } } }));
  await page.route("**/api/account/connect-google", (route) => {
    expect(route.request().postDataJSON()).toEqual({ accountId: signedIn.account.id, currentPassword: password });
    return route.fulfill({ json: { authorizationUrl } });
  });
  await open(page, `${profile}&link=google`, "Welcome back.");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(heading(page, "Connect Google.")).toBeFocused();
  await expect(page.locator("main aside img")).toBeVisible();
  await page.getByRole("button", { name: "Verify password", exact: true }).click();
  const currentPassword = page.getByLabel("Current Memora password", { exact: true });
  await expect(currentPassword).toBeFocused();
  await currentPassword.fill(password);
  await page.getByRole("button", { name: "Verify password", exact: true }).click();
  await expect(page.getByRole("link", { name: "Open Google" })).toHaveAttribute("href", authorizationUrl);
  await expect(page.getByRole("link", { name: "Continue without connecting" })).toHaveAttribute("href", selection);
});

test("browsing Back links use a separate allowlisted context", async ({ page }) => {
  for (const [from, href, label] of [
    ["/", "/", "Back to shopping"], ["/collection/aurelia", "/collection/aurelia", "Back to collection"],
    ["/cart", "/cart", "Back to bag"], ["//external.example", "/collection", "Back to shopping"],
  ]) {
    await open(page, `/profile?${new URLSearchParams({ from, next: "https://external.example" })}`, "Welcome back.");
    await expect(page.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", href);
    const forgot = await page.getByRole("link", { name: "Forgot password?" }).getAttribute("href");
    expect(new URL(forgot ?? "", origin).searchParams.get("next")).toBeNull();
  }
});

test("an existing session uses the validated destination without showing the login form", async ({ page }) => {
  await page.route(/\/api\/account\/session(?:\?|$)/, (route) => route.fulfill({ json: signedIn }));
  await page.route(`${origin}${selection}`, (route) => route.fulfill({ body: "QA checkout destination", contentType: "text/plain" }));
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector('form input[autocomplete="current-password"]')) sessionStorage.setItem("qa-login-was-rendered", "yes");
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(`${origin}${profile}`);
  await expect(page).toHaveURL(`${origin}${selection}`);
  expect(await page.evaluate(() => sessionStorage.getItem("qa-login-was-rendered"))).toBeNull();
});
