import { z } from "zod";

export const registrationPasswordHint = "Use 8–128 characters with an uppercase letter, a number and a special character.";
const invalidEmail = "Enter a valid email address, such as name@example.com.";

export const accountEmailSchema = z.string().trim().min(1, "Enter your email address.").max(254, invalidEmail).pipe(z.email(invalidEmail));
export const accountLoginPasswordSchema = z.string().min(8, "Enter your password (at least 8 characters).").max(128, "Use at most 128 characters.");
export const accountVerificationCodeSchema = z.string().regex(/^\d{6}$/, "Enter the six-digit verification code.");

export const accountPasswordRequirements = [
  { label: "8–128 characters", check: accountLoginPasswordSchema },
  { label: "An uppercase letter", check: z.string().regex(/[A-Z]/, registrationPasswordHint) },
  { label: "A number", check: z.string().regex(/[0-9]/, registrationPasswordHint) },
  { label: "A special character", check: z.string().regex(/[^A-Za-z0-9\s]/, registrationPasswordHint) },
] as const;

const newPassword = accountPasswordRequirements.reduce<z.ZodType<string>>(
  (schema, { check }) => schema.pipe(check), z.string(),
);
const passwords = { password: newPassword, confirmPassword: z.string() };
const passwordsMatch = ({ password, confirmPassword }: { password: string; confirmPassword: string }) => password === confirmPassword;
const mismatch = { path: ["confirmPassword"], message: "Your passwords do not match." };

export const accountNewPasswordSchema = z.object(passwords).refine(passwordsMatch, mismatch);

export const accountRegistrationSchema = z.object({
  fullName: z.string().trim().min(1, "Enter your full name.").max(150, "Enter a name with at most 150 characters."),
  email: accountEmailSchema,
  ...passwords,
}, "Enter your name, email and password.").refine(passwordsMatch, mismatch);
