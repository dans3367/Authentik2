import { blogSubdomainSchema } from "./blogAddress";
import { companyNameSchema } from "./registration";
import { composeAddress } from "./emailCompose";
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

export const professionSchema = z.string().trim()
  .min(1, "Enter your profession")
  .max(100, "Keep your profession to 100 characters or fewer")
  .regex(/^[^\x00-\x1f\x7f]*$/, "Enter your profession on one line");

export const updateCompanySchema = createCompanySchema.extend({
  profession: professionSchema.optional(),
  setupCompleted: z.boolean().optional(),
  geographicalLocation: z.string().optional(),
  language: z.string().optional(),
  businessDescription: z.string().optional(),
  isActive: z.boolean().default(true),
});

const onboardingFields = z.object({
  blogSubdomain: blogSubdomainSchema.optional(), // Light accounts have no newsletters.
  geographicalLocation: z.string().trim().min(1, "Geographical location is required"),
  language: z.string().trim().min(1, "Language is required"),
  replyToEmail: composeAddress,
});

// Strip hidden fields when someone changes account type during setup.
export const completeOnboardingSchema = z.discriminatedUnion("accountType", [
  onboardingFields.extend({
    accountType: z.literal("business"),
    companyName: companyNameSchema,
    businessType: businessTypeSchema,
    businessDescription: z.string().trim().min(10, "Please provide at least 10 characters describing your business"),
    logoUrl: z.string().url().max(2048).optional(),
  }),
  onboardingFields.extend({
    accountType: z.literal("individual"),
    profession: professionSchema,
  }),
]);
