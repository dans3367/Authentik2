import { z } from "zod";
import { profileLinksSchema } from "./socialLinks";

export const businessTypeLimit = 100;
export const businessTypeSchema = z.string().trim()
  .min(1, "Enter your business type")
  .max(businessTypeLimit, "Keep your business type to 100 characters or fewer")
  .regex(/^[^\x00-\x1f\x7f]*$/, "Enter your business type on one line");

export const createCompanySchema = z.object({
  name: z.string().min(1, "Company name is required"),
  address: z.string().optional(),
  companyType: z.string().optional(),
  businessType: businessTypeSchema.or(z.literal("")).optional(),
  companyEmail: z.string().email("Please enter a valid email address").optional().or(z.literal("")),
  phone: z.string().optional(),
  website: z.string().url("Please enter a valid website URL").optional().or(z.literal("")),
  socialLinks: profileLinksSchema.optional(),
  description: z.string().optional(),
});

export const updateCompanySchema = createCompanySchema.extend({
  setupCompleted: z.boolean().optional(),
  geographicalLocation: z.string().optional(),
  language: z.string().optional(),
  businessDescription: z.string().optional(),
  isActive: z.boolean().default(true),
});

// Onboarding wizard schemas
export const completeOnboardingSchema = z.object({
  logoUrl: z.string().url().max(2048).optional(),
  geographicalLocation: z.string().min(1, "Geographical location is required"),
  language: z.string().min(1, "Language is required"),
  businessType: businessTypeSchema,
  businessDescription: z.string().min(10, "Please provide at least 10 characters describing your business"),
});
