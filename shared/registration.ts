import { z } from "zod";

// Used directly by both the signup form and Better Auth. Keep these independent
// of the database schema and its legacy JavaScript build.
export const minSignupPassword = 10;
export const maxSignupPassword = 128;
export const maxSignupCompany = 200;
export const passwordHint = `Use ${minSignupPassword}–${maxSignupPassword} characters with uppercase and lowercase letters, a number and a special character such as !, @ or #.`;

export const signupPassword = z.string()
  .min(minSignupPassword, `Use at least ${minSignupPassword} characters.`)
  .max(maxSignupPassword, `Use at most ${maxSignupPassword} characters.`)
  .regex(/[a-z]/, "Add a lowercase letter.")
  .regex(/[A-Z]/, "Add an uppercase letter.")
  .regex(/[0-9]/, "Add a number.")
  .regex(/[!@#$%^&*(),.?":{}|<>]/, "Add a special character such as !, @ or #.");

export const companyNameSchema = z.string().trim()
  .min(2, "Company name must be at least 2 characters")
  .max(maxSignupCompany, `Company name must be ${maxSignupCompany} characters or fewer`)
  .regex(/^[^\x00-\x1f\x7f]*$/, "Enter your company name on one line");

export const registerSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: signupPassword,
  firstName: z.string().trim().min(1, "First name is required"),
  lastName: z.string().trim().min(1, "Last name is required"),
  // Older signup clients may still provide a business name before onboarding.
  companyName: companyNameSchema.optional(),
  confirmPassword: z.string(),
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export type RegisterData = z.infer<typeof registerSchema>;
