import { z } from "zod";

export const registrationPasswordHint = "Use 8–128 characters with an uppercase letter, a number and a special character.";
const invalidEmail = "Enter a valid email address, such as name@example.com.";

export const accountRegistrationSchema = z.object({
  fullName: z.string().trim().min(1, "Enter your full name.").max(150, "Enter a name with at most 150 characters."),
  email: z.string().trim().max(254, invalidEmail).pipe(z.email(invalidEmail)),
  password: z.string().min(8, registrationPasswordHint).max(128, registrationPasswordHint)
    .regex(/[A-Z]/, registrationPasswordHint)
    .regex(/[0-9]/, registrationPasswordHint)
    .regex(/[^A-Za-z0-9\s]/, registrationPasswordHint),
  confirmPassword: z.string(),
}, "Enter your name, email and password.").refine(
  ({ password, confirmPassword }) => password === confirmPassword,
  { path: ["confirmPassword"], message: "Your passwords do not match." },
);
