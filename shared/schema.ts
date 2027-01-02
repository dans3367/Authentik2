import { sql } from "drizzle-orm";
import { pgTable, bigint, primaryKey, text, varchar, timestamp, boolean, decimal, integer, uuid, uniqueIndex, index, jsonb } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { signupPassword } from "./registration";
import { contentLanguageSchema, type ContentLanguage } from "./contentLanguages";
import { BOOKING_LOGO_BACKGROUND, BOOKING_LOGO_SIZES, BOOKING_LOGO_STYLES, BOOKING_TEMPLATES, DEFAULT_BOOKING_TEMPLATE, type BookingLogoSize, type BookingLogoStyle, type BookingTemplate } from "./bookingTemplates";
import { DEFAULT_BLOG_TEMPLATE, type BlogTemplate } from "./blogTemplates";
import { createCompanySchema, updateCompanySchema, completeOnboardingSchema } from "./companySchemas";
import type { PlanFeatureSet } from "./planFeatures";
import type { ProfileLinks } from "./socialLinks";
import type { IdeaKind, SavedIdeaBatch } from "./newsletterIdeas";

// Better Auth Tables
export const betterAuthUser = pgTable("better_auth_user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
  role: text("role").default('Owner').notNull(), // New users default to Owner role
  tenantId: varchar("tenant_id").default(sql`'00000000-0000-0000-0000-000000000000'`).notNull(), // Placeholder — real tenant created after Stripe payment
  // Additional fields from users table
  firstName: text("first_name"),
  lastName: text("last_name"),
  isActive: boolean("is_active").default(true),
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  twoFactorSecret: text("two_factor_secret"),
  emailVerificationToken: text("email_verification_token"),
  emailVerificationExpires: timestamp("email_verification_expires"),
  lastVerificationEmailSent: timestamp("last_verification_email_sent"),
  lastLoginAt: timestamp("last_login_at"), // Track last login for user management
  menuExpanded: boolean("menu_expanded").default(false), // New field for menu preference
  theme: text("theme").default('light'), // Theme preference: 'light' or 'dark'
  language: text("language").default('en'), // Language preference: 'en' or 'es'
  timezone: text("timezone").default('America/Chicago'), // User timezone in IANA format
  avatarUrl: text("avatar_url"), // User avatar URL from Cloudflare R2
  tokenValidAfter: timestamp("token_valid_after").defaultNow(), // Tokens issued before this time are invalid
  // Stripe fields for subscription management
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  subscriptionStatus: text("subscription_status").default('inactive'), // active, inactive, canceled, past_due
  subscriptionPlanId: varchar("subscription_plan_id"),
  subscriptionStartDate: timestamp("subscription_start_date"),
  subscriptionEndDate: timestamp("subscription_end_date"),
  trialEndsAt: timestamp("trial_ends_at"),
  // Downgrade soft-lock fields
  suspendedByDowngrade: boolean("suspended_by_downgrade").default(false),
  suspendedAt: timestamp("suspended_at"),
  // Company name captured during signup, read by tenant provisioning.
  // Cleared once the tenant/company is created.
  pendingCompanyName: text("pending_company_name"),
  // Per-user dashboard layout and display preferences
  dashboardLayout: jsonb("dashboard_layout").$type<{
    showMascot?: boolean;
    cardOrder?: string[];
    cardSizes?: Record<string, number>;
    cardVisibility?: Record<string, boolean>;
  }>(),
  // Per-user remembered shop selection (from the header selector). Null = "All Shops".
  // Survives logout/login via server read on session load.
  lastSelectedShopId: varchar("last_selected_shop_id"),
  // Theme new newsletters start with, in every editor. Null = no default.
  defaultNewsletterTheme: text("default_newsletter_theme"),
});

export const betterAuthSession = pgTable("better_auth_session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }),
});

export const betterAuthAccount = pgTable("better_auth_account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
});

export const betterAuthVerification = pgTable("better_auth_verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
});

// User roles enum
export const userRoles = ['Owner', 'Administrator', 'Manager', 'Employee'] as const;
export type UserRole = typeof userRoles[number];

// Tenants table for multi-tenancy
export const tenants = pgTable("tenants", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(), // URL-friendly identifier
  blogSubdomain: text("blog_subdomain").unique("tenants_blog_subdomain_unique"),
  domain: text("domain"), // Custom domain (optional)
  isActive: boolean("is_active").default(true),
  settings: text("settings").default('{}'), // JSON settings
  maxUsers: integer("max_users").default(10), // User limit per tenant
  // Account deletion (30-day grace period flow)
  deletionRequestedAt: timestamp("deletion_requested_at"), // when Owner clicked delete
  deletionScheduledAt: timestamp("deletion_scheduled_at"), // when grace period ends / purge runs
  deletionRequestedByUserId: text("deletion_requested_by_user_id"), // Owner who initiated
  deletionReason: text("deletion_reason"), // optional feedback
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Users table removed - now using better_auth_user table only
export const refreshTokens = pgTable("refresh_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  // Device tracking fields
  deviceId: text("device_id").default(sql`gen_random_uuid()`).notNull(), // Unique identifier for the device/session
  deviceName: text("device_name"), // User-friendly device name
  userAgent: text("user_agent"), // Browser/app user agent
  ipAddress: text("ip_address"), // IP address at login
  location: text("location"), // Approximate location (optional)
  lastUsed: timestamp("last_used").defaultNow(),
  isActive: boolean("is_active").default(true),
});

// Stores table for multi-tenant shop management
export const stores = pgTable("stores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: text("name").notNull(),
  address: text("address").notNull(),
  telephone: text("telephone").notNull(),
  email: text("email").notNull(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Shops table for enhanced multi-tenant shop management
export const shops = pgTable("shops", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: text("name").notNull(),
  description: text("description"),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  zipCode: text("zip_code"),
  country: text("country").notNull().default('United States'),
  language: text("language").$type<ContentLanguage>(), // null inherits the company language
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  website: text("website"),
  managerId: varchar("manager_id").references(() => betterAuthUser.id, { onDelete: 'set null' }),
  operatingHours: text("operating_hours"), // JSON string
  status: text("status").default('active'), // active, inactive, maintenance
  logoUrl: text("logo_url"),
  bannerUrl: text("banner_url"),
  category: text("category"), // retail, restaurant, service, etc.
  tags: text("tags").array(), // Array of tags
  socialMedia: text("social_media"), // JSON string of social media links
  settings: text("settings"), // JSON string of custom settings
  isActive: boolean("is_active").default(true),
  isDefault: boolean("is_default").default(false), // Auto-created default shop per tenant
  // Downgrade soft-lock fields
  suspendedByDowngrade: boolean("suspended_by_downgrade").default(false),
  suspendedAt: timestamp("suspended_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const tenantImageInventory = pgTable("tenant_image_inventory", {
  tenantId: varchar("tenant_id").primaryKey().references(() => tenants.id, { onDelete: "cascade" }),
  scannedAt: timestamp("scanned_at", { withTimezone: true }),
});

export const tenantImageObjects = pgTable("tenant_image_objects", {
  tenantId: varchar("tenant_id").notNull().references(() => tenantImageInventory.tenantId, { onDelete: "cascade" }),
  objectKey: text("object_key").notNull(),
  bytes: bigint("bytes", { mode: "number" }).notNull(),
  reservation: varchar("reservation"),
  reservedAt: timestamp("reserved_at", { withTimezone: true }),
}, table => [
  primaryKey({ columns: [table.tenantId, table.objectKey] }),
  index("tenant_image_reservations").on(table.tenantId, table.reservedAt).where(sql`${table.reservedAt} IS NOT NULL`),
]);

// Subscription plans table
export const subscriptionPlans = pgTable("subscription_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(), // Basic, Pro, Enterprise
  displayName: text("display_name").notNull(), // User-friendly name
  description: text("description").notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(), // Monthly price
  yearlyPrice: decimal("yearly_price", { precision: 10, scale: 2 }), // Yearly price (optional discount)
  stripePriceId: text("stripe_price_id").notNull(), // Stripe Price ID for monthly
  stripeYearlyPriceId: text("stripe_yearly_price_id"), // Stripe Price ID for yearly
  features: text("features").array().notNull(), // Array of feature descriptions
  maxUsers: integer("max_users"), // null = unlimited
  maxProjects: integer("max_projects"), // null = unlimited
  maxShops: integer("max_shops"), // null = unlimited
  storageLimit: integer("storage_limit"), // in GB, null = unlimited
  supportLevel: text("support_level").default('email'), // email, priority, dedicated
  trialDays: integer("trial_days").default(7),
  isPopular: boolean("is_popular").default(false),
  isActive: boolean("is_active").default(true),
  sortOrder: integer("sort_order").default(0),
  monthlyEmailLimit: integer("monthly_email_limit").default(100), // Default to Free plan limit
  allowUsersManagement: boolean("allow_users_management").default(false), // Whether plan allows managing users
  allowRolesManagement: boolean("allow_roles_management").default(false), // Whether plan allows managing roles/permissions
  featureSet: text("feature_set").$type<PlanFeatureSet>().notNull().default('full'), // 'light' = contacts, birthdays and yearly contact only
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User subscriptions history table
export const subscriptions = pgTable("subscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }),
  planId: varchar("plan_id").notNull().references(() => subscriptionPlans.id),
  stripeSubscriptionId: text("stripe_subscription_id").notNull().unique(),
  stripeCustomerId: text("stripe_customer_id").notNull(),
  status: text("status").notNull(), // active, canceled, incomplete, past_due, trialing, etc.
  currentPeriodStart: timestamp("current_period_start").notNull(),
  currentPeriodEnd: timestamp("current_period_end").notNull(),
  trialStart: timestamp("trial_start"),
  trialEnd: timestamp("trial_end"),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false),
  canceledAt: timestamp("canceled_at"),
  isYearly: boolean("is_yearly").default(false),
  // Downgrade / upgrade scheduling fields
  downgradeTargetPlanId: varchar("downgrade_target_plan_id"),
  downgradeScheduledAt: timestamp("downgrade_scheduled_at"),
  scheduledPlanIsYearly: boolean("scheduled_plan_is_yearly").default(false),
  previousPlanId: varchar("previous_plan_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Tenant-specific limit overrides
export const tenantLimits = pgTable("tenant_limits", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }).unique(),
  maxShops: integer("max_shops"), // NULL means use subscription plan limit
  maxUsers: integer("max_users"), // NULL means use subscription plan limit
  maxStorageGb: integer("max_storage_gb"), // NULL means use subscription plan limit
  monthlyEmailLimit: integer("monthly_email_limit"), // NULL means use subscription plan limit
  customLimits: text("custom_limits").default('{}'), // JSON for future extensibility
  overrideReason: text("override_reason"), // Why this tenant has custom limits
  createdBy: varchar("created_by").references(() => betterAuthUser.id, { onDelete: 'set null' }),
  expiresAt: timestamp("expires_at"), // NULL means no expiration
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Email tracking split tables - replacing the monolithic outgoing_emails table
export const emailSends = pgTable("email_sends", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  shopId: varchar("shop_id").references(() => shops.id, { onDelete: 'set null' }),

  // Email details
  recipientEmail: text("recipient_email").notNull(),
  recipientName: text("recipient_name"),
  senderEmail: text("sender_email").notNull(),
  senderName: text("sender_name"),
  subject: text("subject").notNull(),
  emailType: text("email_type").notNull(), // 'birthday_card', 'test_card', 'promotional', 'newsletter', 'invitation', 'appointment_reminder'

  // Provider details
  provider: text("provider").notNull(), // 'resend', 'sendgrid', 'mailgun'
  providerMessageId: text("provider_message_id"), // Provider's unique message ID (e.g., Resend email ID)

  // Status tracking
  status: text("status").notNull().default('pending'), // 'pending', 'sent', 'delivered', 'bounced', 'suppressed', 'failed'
  sendAttempts: integer("send_attempts").default(1),
  errorMessage: text("error_message"),

  // Related records
  contactId: varchar("contact_id").references(() => emailContacts.id, { onDelete: 'set null' }),
  newsletterId: varchar("newsletter_id").references(() => newsletters.id, { onDelete: 'set null' }),
  campaignId: varchar("campaign_id").references(() => campaigns.id, { onDelete: 'set null' }),
  promotionId: varchar("promotion_id").references(() => promotions.id, { onDelete: 'set null' }),

  // Timestamps
  sentAt: timestamp("sent_at"),
  deliveredAt: timestamp("delivered_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const emailContent = pgTable("email_content", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  emailSendId: varchar("email_send_id").notNull().references(() => emailSends.id, { onDelete: 'cascade' }),

  // Email content
  htmlContent: text("html_content"),
  textContent: text("text_content"),

  // Provider response data
  providerResponse: text("provider_response"), // JSON response from provider

  // Metadata
  metadata: text("metadata"), // JSON for additional custom data

  // Timestamps
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const emailEvents = pgTable("email_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  emailSendId: varchar("email_send_id").notNull().references(() => emailSends.id, { onDelete: 'cascade' }),

  // Event details
  eventType: text("event_type").notNull(), // 'sent', 'delivered', 'opened', 'clicked', 'bounced', 'complained', 'unsubscribed'
  eventData: text("event_data"), // JSON webhook payload or event data

  // Event metadata
  userAgent: text("user_agent"),
  ipAddress: text("ip_address"),
  webhookId: text("webhook_id"), // Provider webhook event ID

  // Timestamps
  occurredAt: timestamp("occurred_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations for tenant limits (used by relational queries with `with:`)
export const tenantLimitsRelations = relations(tenantLimits, ({ one }) => ({
  tenant: one(tenants, {
    fields: [tenantLimits.tenantId],
    references: [tenants.id],
  }),
  createdByUser: one(betterAuthUser, {
    fields: [tenantLimits.createdBy],
    references: [betterAuthUser.id],
  }),
}));

// Shop limit events for audit and analytics
export const shopLimitEvents = pgTable("shop_limit_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  eventType: text("event_type").notNull(), // 'limit_reached', 'limit_exceeded', 'limit_increased', etc.
  shopCount: integer("shop_count").notNull(),
  limitValue: integer("limit_value"), // The limit at the time of the event
  subscriptionPlanId: varchar("subscription_plan_id").references(() => subscriptionPlans.id, { onDelete: 'set null' }),
  customLimitId: varchar("custom_limit_id").references(() => tenantLimits.id, { onDelete: 'set null' }),
  metadata: text("metadata").default('{}'), // JSON for additional event data
  createdAt: timestamp("created_at").defaultNow(),
});

// Email verification tokens table (missing from current schema)
export const verificationTokens = pgTable("verification_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Temporary 2FA sessions table for managing 2FA verification flow
export const temp2faSessions = pgTable("temp_2fa_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionToken: text("session_token").notNull().unique(), // Pending challenge or verified session ID
  userId: text("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  verified: boolean("verified").default(false), // Whether 2FA code has been verified
  // SHA-256 hex of `${ip}|${userAgent}` captured when the temp session was
  // created. /verify-2fa must present a matching binding or the temp session
  // is rejected, so a leaked token cannot be redeemed from a different
  // device/network.
  clientBinding: text("client_binding"),
  // Per-temp-session TOTP failure counter. Lives on the row (not in process
  // memory) so a) it survives restarts, b) it's shared across workers, and
  // c) it cannot be evicted by inflating an in-memory map with bogus
  // tokens. Incremented atomically by /verify-2fa via UPDATE ... RETURNING.
  attemptCount: integer("attempt_count").notNull().default(0),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Email contacts tables for contact management
export const emailContacts = pgTable("email_contacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  shopId: varchar("shop_id").references(() => shops.id, { onDelete: 'set null' }),
  email: text("email").notNull(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  status: text("status").notNull().default('active'), // active, unsubscribed, bounced, suppressed, pending
  addedDate: timestamp("added_date").defaultNow(),
  lastActivity: timestamp("last_activity"),
  emailsSent: integer("emails_sent").default(0),
  emailsOpened: integer("emails_opened").default(0),
  // Birthday tracking fields
  birthday: text("birthday"), // Date in YYYY-MM-DD format
  birthdayEmailEnabled: boolean("birthday_email_enabled").default(false), // Whether user wants birthday emails
  birthdayUnsubscribeReason: text("birthday_unsubscribe_reason"), // Reason for unsubscribing from birthday emails
  birthdayUnsubscribedAt: timestamp("birthday_unsubscribed_at"), // Timestamp when unsubscribed from birthday emails
  // Consent tracking fields
  consentGiven: boolean("consent_given").notNull().default(false),
  consentDate: timestamp("consent_date"),
  consentMethod: text("consent_method"), // 'manual_add', 'form_submission', 'import', 'api'
  consentIpAddress: text("consent_ip_address"),
  consentUserAgent: text("consent_user_agent"),
  addedByUserId: varchar("added_by_user_id").references(() => betterAuthUser.id, { onDelete: 'set null' }),
  // Address fields
  address: text("address"),
  city: text("city"),
  state: text("state"),
  zipCode: text("zip_code"),
  country: text("country"),
  // Contact fields
  phoneNumber: text("phone_number"),
  dateOfBirth: text("date_of_birth"), // Date of birth in YYYY-MM-DD format
  preferredLanguage: text("preferred_language").default('en'), // ISO 639-1 language code for communications
  // Email preference fields (segmented unsubscribe)
  prefTransactional: boolean("pref_transactional").notNull().default(true),
  prefMarketing: boolean("pref_marketing").notNull().default(true),
  prefCustomerEngagement: boolean("pref_customer_engagement").notNull().default(true),
  prefBirthdays: boolean("pref_birthdays"), // NULL inherits the original engagement preference
  prefNewsletters: boolean("pref_newsletters").notNull().default(true),
  prefSurveysForms: boolean("pref_surveys_forms").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  tenantEmailUnique: uniqueIndex("email_contacts_tenant_email_unique").on(table.tenantId, table.email),
}));

export const emailLists = pgTable("email_lists", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: text("name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const contactTags = pgTable("contact_tags", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  shopId: varchar("shop_id").references(() => shops.id, { onDelete: 'set null' }),
  name: text("name").notNull(),
  color: text("color").default('#3B82F6'),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Junction tables for many-to-many relationships
export const contactListMemberships = pgTable("contact_list_memberships", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  contactId: varchar("contact_id").notNull().references(() => emailContacts.id, { onDelete: 'cascade' }),
  listId: varchar("list_id").notNull().references(() => emailLists.id, { onDelete: 'cascade' }),
  addedAt: timestamp("added_at").defaultNow(),
});

export const contactTagAssignments = pgTable("contact_tag_assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  contactId: varchar("contact_id").notNull().references(() => emailContacts.id, { onDelete: 'cascade' }),
  tagId: varchar("tag_id").notNull().references(() => contactTags.id, { onDelete: 'cascade' }),
  assignedAt: timestamp("assigned_at").defaultNow(),
});

// Segment lists for customer segmentation
export const segmentLists = pgTable("segment_lists", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  shopId: varchar("shop_id").references(() => shops.id, { onDelete: 'set null' }), // shop this segment belongs to (null for universal)
  name: text("name").notNull(),
  description: text("description"),
  type: text("type").notNull(), // 'all', 'selected', 'tags'
  selectedContactIds: text("selected_contact_ids").array().default(sql`'{}'::text[]`), // Array of contact IDs for 'selected' type
  selectedTagIds: text("selected_tag_ids").array().default(sql`'{}'::text[]`), // Array of tag IDs for 'tags' type
  isUniversal: boolean("is_universal").default(false), // true = spans multiple shops
  selectedShopIds: text("selected_shop_ids").array().default(sql`'{}'::text[]`), // shops to include when isUniversal
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Companies table for multi-tenant company information
export const companies = pgTable("companies", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  ownerId: varchar("owner_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }), // Links to account owner
  name: text("name").notNull(),
  address: text("address"),
  companyType: text("company_type"), // e.g., Corporation, LLC, Partnership, etc.
  companyEmail: text("company_email"),
  phone: text("phone"),
  website: text("website"),
  socialLinks: jsonb("social_links").$type<ProfileLinks>(),
  description: text("description"),
  // Onboarding wizard fields
  accountType: text("account_type", { enum: ["business", "individual"] }).notNull().default("business"),
  profession: text("profession"),
  replyToEmail: text("reply_to_email"),
  setupCompleted: boolean("setup_completed").default(false),
  geographicalLocation: text("geographical_location"),
  language: text("language").default('en'), // Language for outgoing communications
  businessType: text("business_type"),
  businessDescription: text("business_description"), // AI context for platform personalization
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});


// An explicit request creates one job per newsletter or form in the selected style.
// Successful jobs are removed in the same transaction that saves their drafts.
export const initialSetupJobs = pgTable("initial_setup_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: varchar("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  requestedBy: text("requested_by").references(() => betterAuthUser.id, { onDelete: "cascade" }),
  shopId: varchar("shop_id").references(() => shops.id, { onDelete: "cascade" }),
  brief: jsonb("brief"),
  attempts: integer("attempts").notNull().default(0),
  runAfter: timestamp("run_after", { withTimezone: true }).notNull().defaultNow(),
}, table => ({
  due: index("initial_setup_jobs_due_idx").on(table.runAfter),
}));

export const formEmbedSettings = pgTable("form_embed_settings", {
  tenantId: varchar("tenant_id").primaryKey().references(() => tenants.id, { onDelete: 'cascade' }),
  origins: text("origins").array().notNull().default(sql`'{}'::text[]`),
});

// Forms table for DragFormMaster integration with multi-tenancy
export const forms = pgTable("forms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  shopId: varchar("shop_id").references(() => shops.id, { onDelete: 'set null' }),
  userId: varchar("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category").notNull().default('intake'), // 'intake' for sign-ups/newsletters, 'survey' for questionnaires/feedback
  formData: text("form_data").notNull(), // JSON string of form structure
  theme: text("theme").default('modern'),
  isActive: boolean("is_active").default(true),
  responseCount: integer("response_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Form responses table for storing form submissions
export const formResponses = pgTable("form_responses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  shopId: varchar("shop_id").references(() => shops.id, { onDelete: 'set null' }),
  formId: varchar("form_id").notNull().references(() => forms.id, { onDelete: 'cascade' }),
  responseData: text("response_data").notNull(), // JSON string of form responses
  submittedAt: timestamp("submitted_at").defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
});

export const newsletterIdeaBatches = pgTable("newsletter_idea_batches", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  userId: text("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }),
  shopId: varchar("shop_id").references(() => shops.id, { onDelete: 'cascade' }),
  kind: text("kind").$type<IdeaKind>().notNull(),
  ideas: jsonb("ideas").$type<SavedIdeaBatch["ideas"]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => ({
  history: index("newsletter_idea_batches_history_idx").on(table.tenantId, table.userId, table.shopId, table.kind, table.id),
}));

// Newsletters table for newsletter management
export const newsletters = pgTable("newsletters", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  shopId: varchar("shop_id").references(() => shops.id, { onDelete: 'set null' }),
  userId: varchar("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }),
  title: text("title").notNull(),
  subject: text("subject").notNull(),
  content: text("content").notNull(), // HTML content of the newsletter
  puckData: text("puck_data"), // Editable JSON for Editor v1/v2/v3 (legacy rows may hold retired Notion-like or Classic/Puck data)
  status: text("status").notNull().default('draft'), // draft, ready_to_send, pending_review, scheduled, sending, sent
  scheduledAt: timestamp("scheduled_at"),
  sentAt: timestamp("sent_at"),
  // Customer segmentation fields
  recipientType: text("recipient_type").notNull().default('all'), // all, selected, tags
  selectedContactIds: text("selected_contact_ids").array(), // Array of contact IDs
  selectedTagIds: text("selected_tag_ids").array(), // Array of tag IDs
  recipientCount: integer("recipient_count").default(0),
  openCount: integer("open_count").default(0),
  uniqueOpenCount: integer("unique_open_count").default(0),
  clickCount: integer("click_count").default(0),
  // Reviewer approval fields
  requiresReviewerApproval: boolean("requires_reviewer_approval").default(false),
  reviewerId: varchar("reviewer_id").references(() => betterAuthUser.id, { onDelete: 'set null' }),
  reviewStatus: text("review_status").default('pending'), // pending, approved, rejected
  reviewedAt: timestamp("reviewed_at"),
  reviewNotes: text("review_notes"),
  reviewerApprovalCode: text("reviewer_approval_code"), // SHA-256 hash of the 6-digit approval code (plaintext sent via email only)
  triggerRunId: text("trigger_run_id"), // Trigger.dev run ID for scheduled sends (used for cancellation)
  deletedAt: timestamp("deleted_at"), // Soft delete: when set, newsletter is hidden from UI but preserved for analytics
  reactionsEnabled: boolean("reactions_enabled").notNull().default(true), // Enable/disable emoji reactions for this newsletter
  emailType: text("email_type").default('newsletter'), // 'newsletter' | 'promotion' | 'advertise' (retired, treated as a promotion)
  archivedAt: timestamp("archived_at"), // When set, newsletter is hidden from the main kanban view
  // Web publication fields — allows newsletters to be viewed in a browser via /n/:tenantSlug/:webSlug
  publishToBlog: boolean("publish_to_blog").notNull().default(true), // Whether to publish this newsletter on the public blog after sending
  publishedAt: timestamp("published_at"), // When set, newsletter is publicly viewable on the web
  webSlug: text("web_slug"), // URL-friendly slug for the newsletter (auto-generated from title)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  uniqueTenantWebSlug: uniqueIndex("newsletters_tenant_web_slug_idx").on(table.tenantId, table.webSlug).where(sql`web_slug IS NOT NULL`),
}));

// Newsletter task status for tracking processing stages
export const newsletterTaskStatus = pgTable("newsletter_task_status", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  newsletterId: varchar("newsletter_id").notNull().references(() => newsletters.id, { onDelete: 'cascade' }),
  taskType: text("task_type").notNull(), // 'validation', 'processing', 'sending', 'analytics'
  taskName: text("task_name").notNull(),
  status: text("status").notNull().default('pending'), // 'pending', 'running', 'completed', 'failed'
  progress: integer("progress").default(0), // 0-100
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  duration: integer("duration"), // Duration in milliseconds
  details: text("details"), // Additional status information
  errorMessage: text("error_message"), // Error details if failed
  metadata: text("metadata"), // JSON string for additional data
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Newsletter translations cache - stores AI-translated newsletter content per language
export const newsletterTranslations = pgTable("newsletter_translations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  newsletterId: varchar("newsletter_id").notNull().references(() => newsletters.id, { onDelete: 'cascade' }),
  sourceLanguage: text("source_language").notNull().default('en'), // ISO 639-1 code of the original content
  targetLanguage: text("target_language").notNull(), // ISO 639-1 code of the translated content
  translatedSubject: text("translated_subject").notNull(), // Translated email subject line
  translatedContent: text("translated_content").notNull(), // Translated HTML content (pre-wrapped)
  contentHash: text("content_hash").notNull(), // SHA-256 hash of source content — used for cache invalidation
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  uniqueNewsletterLanguage: uniqueIndex("newsletter_translations_unique_idx").on(table.newsletterId, table.targetLanguage),
}));

// Newsletter reviewer settings for tenant-wide reviewer configuration
export const newsletterReviewerSettings = pgTable("newsletter_reviewer_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }).unique(),
  enabled: boolean("enabled").notNull().default(false), // Whether reviewer approval is required
  reviewerId: varchar("reviewer_id").references(() => betterAuthUser.id, { onDelete: 'set null' }), // Default reviewer
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Newsletter reactions table for tracking reader emoji reactions
// GDPR/Compliance Note: ip_address and user_agent are personal data (Recital 30).
// Retention policy: keep raw request identifiers for a limited period (default: 12 months)
// after reacted_at, then anonymize these fields and set reacted_anonymized_at.
// Use the scheduled anonymization job (tools/anonymize-newsletter-reactions.ts) to enforce policy.
export const newsletterReactions = pgTable("newsletter_reactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  newsletterId: varchar("newsletter_id").notNull().references(() => newsletters.id, { onDelete: 'cascade' }),
  recipientEmail: text("recipient_email").notNull(),
  reactionType: text("reaction_type").notNull(), // 'love_it', 'liked_it', 'cool', 'dont_agree', 'dislike'
  reactionToken: text("reaction_token").notNull().unique(), // Unique token for identification
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  reactedAt: timestamp("reacted_at").notNull().defaultNow(),
  reactedRetentionExpires: timestamp("reacted_retention_expires"),
  reactedAnonymizedAt: timestamp("reacted_anonymized_at"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  newsletterIdx: index("idx_newsletter_reactions_newsletter").on(table.newsletterId),
  tenantNewsletterIdx: index("idx_newsletter_reactions_tenant_newsletter").on(table.tenantId, table.newsletterId),
  tokenIdx: index("idx_newsletter_reactions_token").on(table.reactionToken),
  typeIdx: index("idx_newsletter_reactions_type").on(table.newsletterId, table.reactionType),
  retentionIdx: index("idx_newsletter_reactions_retention").on(table.reactedRetentionExpires),
  uniqueVoteIdx: uniqueIndex("idx_newsletter_reactions_unique_vote").on(table.newsletterId, table.recipientEmail),
}));

// Campaigns table for campaign management
export const campaigns = pgTable("campaigns", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }),
  name: text("name").notNull(),
  description: text("description"),
  type: text("type").notNull().default('email'), // email, sms, push, social, intake_form
  status: text("status").notNull().default('draft'), // draft, active, paused, completed, cancelled
  budget: decimal("budget", { precision: 10, scale: 2 }),
  currency: text("currency").default('USD'),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  targetAudience: text("target_audience"), // JSON string describing target audience
  goals: text("goals").array(), // Array of campaign goals
  kpis: text("kpis"), // JSON string of key performance indicators
  settings: text("settings"), // JSON string of campaign-specific settings
  // Analytics fields
  impressions: integer("impressions").default(0),
  clicks: integer("clicks").default(0),
  conversions: integer("conversions").default(0),
  spent: decimal("spent", { precision: 10, scale: 2 }).default('0'),
  // Reviewer approval fields
  requiresReviewerApproval: boolean("requires_reviewer_approval").default(false),
  reviewerId: varchar("reviewer_id").references(() => betterAuthUser.id, { onDelete: 'set null' }),
  reviewStatus: text("review_status").default('pending'), // pending, approved, rejected
  reviewedAt: timestamp("reviewed_at"),
  reviewNotes: text("review_notes"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Campaign-Newsletter junction table for aggregating newsletter analytics across campaigns
export const campaignNewsletters = pgTable("campaign_newsletters", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").notNull().references(() => campaigns.id, { onDelete: 'cascade' }),
  newsletterId: varchar("newsletter_id").notNull().references(() => newsletters.id, { onDelete: 'cascade' }),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  addedAt: timestamp("added_at").defaultNow(),
}, (table) => ({
  campaignNewsletterUnique: uniqueIndex("campaign_newsletter_unique").on(table.campaignId, table.newsletterId),
  campaignIdx: index("idx_campaign_newsletters_campaign").on(table.campaignId),
  newsletterIdx: index("idx_campaign_newsletters_newsletter").on(table.newsletterId),
}));

// Campaign-Form junction table for aggregating intake form signups across campaigns
export const campaignForms = pgTable("campaign_forms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").notNull().references(() => campaigns.id, { onDelete: 'cascade' }),
  formId: varchar("form_id").notNull().references(() => forms.id, { onDelete: 'cascade' }),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  addedAt: timestamp("added_at").defaultNow(),
}, (table) => ({
  campaignFormUnique: uniqueIndex("campaign_form_unique").on(table.campaignId, table.formId),
  campaignIdx: index("idx_campaign_forms_campaign").on(table.campaignId),
  formIdx: index("idx_campaign_forms_form").on(table.formId),
}));

// Email activity tracking for webhook events
export const emailActivity = pgTable("email_activity", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  contactId: varchar("contact_id").notNull().references(() => emailContacts.id, { onDelete: 'cascade' }),
  campaignId: varchar("campaign_id").references(() => campaigns.id, { onDelete: 'set null' }),
  newsletterId: varchar("newsletter_id").references(() => newsletters.id, { onDelete: 'set null' }),
  activityType: text("activity_type").notNull(), // 'queued', 'sent', 'delivered', 'opened', 'clicked', 'bounced', 'complained', 'unsubscribed'
  activityData: text("activity_data"), // JSON string with additional event data
  userAgent: text("user_agent"),
  ipAddress: text("ip_address"),
  webhookId: text("webhook_id"), // Resend webhook event ID
  webhookData: text("webhook_data"), // Full webhook payload for debugging
  occurredAt: timestamp("occurred_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  // Unique constraint on (webhookId, tenantId) for idempotent webhook processing
  // Used by ON CONFLICT clause to prevent duplicate activity logging
  // Note: PostgreSQL allows multiple NULL values in unique constraints
  webhookIdTenantIdUnique: uniqueIndex("email_activity_webhook_id_tenant_id_unique")
    .on(table.webhookId, table.tenantId),
}));

// Per-contact unsubscribe tokens (long-lived until used once)
export const unsubscribeTokens = pgTable("unsubscribe_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  contactId: varchar("contact_id").notNull().references(() => emailContacts.id, { onDelete: 'cascade' }),
  token: text("token").notNull().unique(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Universal bounced emails list - prevents sending to any email that has ever bounced
export const bouncedEmails = pgTable("bounced_emails", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(), // The bounced email address
  bounceType: text("bounce_type").notNull().default('hard'), // 'hard', 'soft', 'complaint', 'suppressed'
  bounceReason: text("bounce_reason"), // Detailed reason for the bounce
  bounceSubType: text("bounce_sub_type"), // More specific bounce classification
  firstBouncedAt: timestamp("first_bounced_at").notNull(), // When this email first bounced
  lastBouncedAt: timestamp("last_bounced_at").notNull(), // Most recent bounce
  bounceCount: integer("bounce_count").default(1), // Number of times this email has bounced
  // Source information
  sourceTenantId: varchar("source_tenant_id").references(() => tenants.id, { onDelete: 'set null' }), // Tenant where first bounce occurred
  sourceNewsletterId: varchar("source_newsletter_id").references(() => newsletters.id, { onDelete: 'set null' }), // Newsletter that caused first bounce
  sourceCampaignId: varchar("source_campaign_id").references(() => campaigns.id, { onDelete: 'set null' }), // Campaign that caused first bounce
  // Webhook information
  webhookId: text("webhook_id"), // Resend webhook event ID that triggered this
  webhookData: text("webhook_data"), // Full webhook payload for debugging
  // Status tracking
  isActive: boolean("is_active").default(true), // Whether this bounce is still active
  suppressionReason: text("suppression_reason"), // Why this email is suppressed
  lastAttemptedAt: timestamp("last_attempted_at"), // Last time we tried to send to this email
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Scheduled emails table - persists scheduled emails across server restarts
export const scheduledEmails = pgTable("scheduled_emails", {
  id: varchar("id").primaryKey(), // Use the queue ID from the email queue
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  contactId: varchar("contact_id").references(() => emailContacts.id, { onDelete: 'cascade' }),
  // Email details
  to: text("to").notNull(), // JSON array of recipient emails
  subject: text("subject").notNull(),
  html: text("html"),
  text: text("text"),
  // Scheduling details
  scheduledAt: timestamp("scheduled_at").notNull(), // When the email should be sent
  status: text("status").notNull().default('pending'), // 'pending', 'processing', 'sent', 'failed', 'retrying'
  providerId: text("provider_id"), // Email provider to use
  // Attempt tracking
  attemptCount: integer("attempt_count").default(0),
  lastAttemptAt: timestamp("last_attempt_at"),
  nextRetryAt: timestamp("next_retry_at"),
  error: text("error"), // Last error message if failed
  // Metadata
  metadata: text("metadata"), // JSON metadata (contactId, recipientId, type, etc.)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// One email a contact receives on the same day every year (see server/services/yearlyContact.ts)
export const yearlyContactEmails = pgTable("yearly_contact_emails", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  contactId: varchar("contact_id").notNull().references(() => emailContacts.id, { onDelete: 'cascade' }),
  createdBy: varchar("created_by"),
  subject: text("subject").notNull(),
  html: text("html").notNull(), // As written, with placeholders; filled in at each send
  month: integer("month").notNull(), // 1-12
  day: integer("day").notNull(), // 1-31; Feb 29 is sent on Feb 28 in other years
  time: text("time").notNull(), // HH:MM in `timezone`
  timezone: text("timezone").notNull(),
  nextSendAt: timestamp("next_send_at").notNull(),
  lastSentAt: timestamp("last_sent_at"),
  lastError: text("last_error"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  nextSendAtIdx: index("yearly_contact_emails_next_send_at_idx").on(table.nextSendAt),
  contactIdIdx: index("yearly_contact_emails_contact_id_idx").on(table.contactId),
}));

// ─── Convex Newsletter Tracking Mirror Tables ────────────────────────────────
// Local PostgreSQL copies of Convex real-time newsletter tracking data.
// Used as a backup/fallback for webhook-driven email activity processing.

export const convexNewsletterSends = pgTable("convex_newsletter_sends", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  convexId: text("convex_id").unique(),
  tenantId: varchar("tenant_id").notNull(),
  newsletterId: varchar("newsletter_id").notNull(),
  groupUUID: text("group_uuid").notNull(),
  recipientEmail: text("recipient_email").notNull(),
  recipientId: text("recipient_id"),
  recipientName: text("recipient_name"),
  providerMessageId: text("provider_message_id"),
  status: text("status").notNull().default('queued'),
  error: text("error"),
  sentAt: timestamp("sent_at"),
  deliveredAt: timestamp("delivered_at"),
  firstOpenedAt: timestamp("first_opened_at"),
  lastOpenedAt: timestamp("last_opened_at"),
  firstClickedAt: timestamp("first_clicked_at"),
  openCount: integer("open_count").notNull().default(0),
  clickCount: integer("click_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  newsletterIdx: index("idx_cvx_sends_newsletter").on(table.newsletterId),
  tenantNewsletterIdx: index("idx_cvx_sends_tenant_newsletter").on(table.tenantId, table.newsletterId),
  providerMessageIdx: index("idx_cvx_sends_provider_message").on(table.providerMessageId),
  recipientIdx: index("idx_cvx_sends_recipient").on(table.tenantId, table.recipientEmail),
  recipientNewsletterIdx: index("idx_cvx_sends_recipient_newsletter").on(table.recipientEmail, table.newsletterId),
  statusIdx: index("idx_cvx_sends_status").on(table.newsletterId, table.status),
  recipientEmailIdx: index("idx_cvx_sends_recipient_email").on(table.recipientEmail),
  newsletterRecipientIdx: index("idx_cvx_sends_newsletter_recipient").on(table.newsletterId, table.recipientEmail),
}));

export const convexNewsletterEvents = pgTable("convex_newsletter_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  convexId: text("convex_id").unique(),
  tenantId: varchar("tenant_id").notNull(),
  newsletterId: varchar("newsletter_id").notNull(),
  newsletterSendId: varchar("newsletter_send_id"),
  recipientEmail: text("recipient_email").notNull(),
  eventType: text("event_type").notNull(),
  providerMessageId: text("provider_message_id"),
  metadata: jsonb("metadata"), // Extra event data (link clicked, user agent, IP, etc.)
  occurredAt: timestamp("occurred_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  newsletterIdx: index("idx_cvx_events_newsletter").on(table.newsletterId),
  tenantNewsletterIdx: index("idx_cvx_events_tenant_newsletter").on(table.tenantId, table.newsletterId),
  sendIdx: index("idx_cvx_events_send").on(table.newsletterSendId),
  typeIdx: index("idx_cvx_events_type").on(table.newsletterId, table.eventType),
  occurredIdx: index("idx_cvx_events_occurred").on(table.newsletterId, table.occurredAt),
  providerEventIdx: index("idx_cvx_events_provider_event").on(table.providerMessageId, table.eventType),
  recipientNewsletterEventIdx: index("idx_cvx_events_recipient_newsletter_event").on(table.recipientEmail, table.newsletterId, table.eventType),
}));

export const convexNewsletterStats = pgTable("convex_newsletter_stats", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  convexId: text("convex_id").unique(),
  tenantId: varchar("tenant_id").notNull(),
  newsletterId: varchar("newsletter_id").notNull().unique(),
  status: text("status").notNull().default('sending'),
  totalRecipients: integer("total_recipients").notNull().default(0),
  queued: integer("queued").notNull().default(0),
  sent: integer("sent").notNull().default(0),
  delivered: integer("delivered").notNull().default(0),
  opened: integer("opened").notNull().default(0),
  uniqueOpens: integer("unique_opens").notNull().default(0),
  clicked: integer("clicked").notNull().default(0),
  uniqueClicks: integer("unique_clicks").notNull().default(0),
  bounced: integer("bounced").notNull().default(0),
  complained: integer("complained").notNull().default(0),
  failed: integer("failed").notNull().default(0),
  suppressed: integer("suppressed").default(0),
  unsubscribed: integer("unsubscribed").notNull().default(0),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  lastEventAt: timestamp("last_event_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  tenantIdx: index("idx_cvx_stats_tenant").on(table.tenantId),
}));

// Relations
export const tenantRelations = relations(tenants, ({ many }) => ({
  users: many(betterAuthUser),
  stores: many(stores),
  shops: many(shops),
  forms: many(forms),
  refreshTokens: many(refreshTokens),
  verificationTokens: many(verificationTokens),
  formResponses: many(formResponses),
  emailContacts: many(emailContacts),
  emailLists: many(emailLists),
  contactTags: many(contactTags),
  contactListMemberships: many(contactListMemberships),
  contactTagAssignments: many(contactTagAssignments),
  segmentLists: many(segmentLists),
  newsletters: many(newsletters),
  campaigns: many(campaigns),
  emailActivities: many(emailActivity),
  bouncedEmails: many(bouncedEmails),
  birthdaySettings: many(birthdaySettings),
}));

export const betterAuthSessionRelations = relations(betterAuthSession, ({ one }) => ({
  user: one(betterAuthUser, {
    fields: [betterAuthSession.userId],
    references: [betterAuthUser.id],
  }),
}));

export const betterAuthUserRelations = relations(betterAuthUser, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [betterAuthUser.tenantId],
    references: [tenants.id],
  }),
  sessions: many(betterAuthSession),
  refreshTokens: many(refreshTokens),
  forms: many(forms),
  verificationTokens: many(verificationTokens),
  ownedCompanies: many(companies),
  newsletters: many(newsletters),
  campaigns: many(campaigns),
  managedShops: many(shops),
  subscription: one(subscriptions, {
    fields: [betterAuthUser.id],
    references: [subscriptions.userId],
  }),
}));

export const companyRelations = relations(companies, ({ one }) => ({
  tenant: one(tenants, {
    fields: [companies.tenantId],
    references: [tenants.id],
  }),
  owner: one(betterAuthUser, {
    fields: [companies.ownerId],
    references: [betterAuthUser.id],
  }),
}));


export const formRelations = relations(forms, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [forms.tenantId],
    references: [tenants.id],
  }),
  user: one(betterAuthUser, {
    fields: [forms.userId],
    references: [betterAuthUser.id],
  }),
  responses: many(formResponses),
}));

export const formResponseRelations = relations(formResponses, ({ one }) => ({
  tenant: one(tenants, {
    fields: [formResponses.tenantId],
    references: [tenants.id],
  }),
  form: one(forms, {
    fields: [formResponses.formId],
    references: [forms.id],
  }),
}));

export const refreshTokenRelations = relations(refreshTokens, ({ one }) => ({
  tenant: one(tenants, {
    fields: [refreshTokens.tenantId],
    references: [tenants.id],
  }),
  user: one(betterAuthUser, {
    fields: [refreshTokens.userId],
    references: [betterAuthUser.id],
  }),
}));

export const verificationTokenRelations = relations(verificationTokens, ({ one }) => ({
  tenant: one(tenants, {
    fields: [verificationTokens.tenantId],
    references: [tenants.id],
  }),
  user: one(betterAuthUser, {
    fields: [verificationTokens.userId],
    references: [betterAuthUser.id],
  }),
}));

export const subscriptionRelations = relations(subscriptions, ({ one }) => ({
  user: one(betterAuthUser, {
    fields: [subscriptions.userId],
    references: [betterAuthUser.id],
  }),
  plan: one(subscriptionPlans, {
    fields: [subscriptions.planId],
    references: [subscriptionPlans.id],
  }),
}));

export const subscriptionPlanRelations = relations(subscriptionPlans, ({ many }) => ({
  subscriptions: many(subscriptions),
}));

export const storeRelations = relations(stores, ({ one }) => ({
  tenant: one(tenants, {
    fields: [stores.tenantId],
    references: [tenants.id],
  }),
}));

export const shopRelations = relations(shops, ({ one }) => ({
  tenant: one(tenants, {
    fields: [shops.tenantId],
    references: [tenants.id],
  }),
  manager: one(betterAuthUser, {
    fields: [shops.managerId],
    references: [betterAuthUser.id],
  }),
}));

export const insertUserSchema = createInsertSchema(betterAuthUser).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  twoFactorToken: z.string().optional(),
  rememberMe: z.boolean().optional().default(false),
});

export { registerSchema, type RegisterData } from "./registration";

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  password: z.string()
    .min(10, "Password must be at least 10 characters")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[!@#$%^&*(),.?":{}|<>]/, "Password must contain at least one special character"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

// Owner registration schema - includes organization details
export const registerOwnerSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  confirmPassword: z.string(),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  organizationName: z.string().min(1, "Organization name is required"),
  organizationSlug: z.string()
    .min(1, "Organization identifier is required")
    .regex(/^[a-z0-9-]+$/, "Only lowercase letters, numbers, and hyphens allowed")
    .max(50, "Organization identifier must be 50 characters or less"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

export const updateProfileSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Please enter a valid email address"),
  theme: z.enum(['light', 'dark']).optional(),
  language: z.enum(['en', 'es']).optional(),
  timezone: z.string().optional(),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(1, "Verification token is required"),
});

export const resendVerificationSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: signupPassword,
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export const enable2FASchema = z.object({
  token: z.string().min(6, "Please enter a 6-digit code").max(6, "Please enter a 6-digit code"),
});

export const disable2FASchema = z.object({
  token: z.string().min(6, "Please enter a 6-digit code").max(6, "Please enter a 6-digit code"),
});

export const verify2FASchema = z.object({
  token: z.string().min(6, "Please enter a 6-digit code").max(6, "Please enter a 6-digit code"),
});

// Device session management schemas
export const createDeviceSessionSchema = z.object({
  deviceName: z.string().optional(),
  userAgent: z.string().optional(),
  ipAddress: z.string().optional(),
  location: z.string().optional(),
});

// User management schemas - excludes Owner role from regular user creation/editing
const nonOwnerRoles = ['Administrator', 'Manager', 'Employee'] as const;
export { nonOwnerRoles };
export const createUserSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  role: z.enum(nonOwnerRoles).default('Employee'),
  password: signupPassword,
  confirmPassword: z.string(),
  emailVerified: z.boolean().default(true),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export const updateUserSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Please enter a valid email address"),
  role: z.enum(nonOwnerRoles),
  isActive: z.boolean(),
});

export const userFiltersSchema = z.object({
  search: z.string().optional(),
  role: z.enum(userRoles).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  showInactive: z.preprocess((val) => {
    if (typeof val === 'string') {
      return val === 'true';
    }
    return val;
  }, z.boolean()).default(false),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof betterAuthUser.$inferSelect;
export type LoginCredentials = z.infer<typeof loginSchema>;
export type RegisterOwnerData = z.infer<typeof registerOwnerSchema>;
export type ForgotPasswordData = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordData = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileData = z.infer<typeof updateProfileSchema>;
export type ChangePasswordData = z.infer<typeof changePasswordSchema>;
export type Enable2FAData = z.infer<typeof enable2FASchema>;
export type Disable2FAData = z.infer<typeof disable2FASchema>;
export type Verify2FAData = z.infer<typeof verify2FASchema>;
export type RefreshToken = typeof refreshTokens.$inferSelect;
export type DeviceSession = typeof refreshTokens.$inferSelect;
export type CreateDeviceSessionData = z.infer<typeof createDeviceSessionSchema>;
export type VerifyEmailData = z.infer<typeof verifyEmailSchema>;
export type ResendVerificationData = z.infer<typeof resendVerificationSchema>;

// User management types
export type CreateUserData = z.infer<typeof createUserSchema>;
export type UpdateUserData = z.infer<typeof updateUserSchema>;
export type UserFilters = z.infer<typeof userFiltersSchema>;

// Subscription types
export type SubscriptionPlan = typeof subscriptionPlans.$inferSelect;
export type InsertSubscriptionPlan = typeof subscriptionPlans.$inferInsert;
export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = typeof subscriptions.$inferInsert;

// API Response types
export interface UserSubscriptionResponse {
  subscription: (Subscription & {
    plan: SubscriptionPlan;
    trialEligible: boolean;
    canManageRenewal: boolean;
    scheduledChange: {
      planId: string;
      displayName: string;
      isYearly: boolean;
      price: string | null;
      effectiveDate: string;
    } | null;
  }) | null;
}

// Subscription schemas
export const subscriptionPlanSchema = createInsertSchema(subscriptionPlans);
export const createSubscriptionSchema = createInsertSchema(subscriptions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Billing schemas
export const billingInfoSchema = z.object({
  planId: z.string(),
  billingCycle: z.enum(['monthly', 'yearly']),
  paymentMethodId: z.string().optional(),
});

export type BillingInfo = z.infer<typeof billingInfoSchema>;

// Store types
export type Store = typeof stores.$inferSelect;
export type InsertStore = z.infer<typeof insertStoreSchema>;
export type CreateStoreData = z.infer<typeof createStoreSchema>;
export type UpdateStoreData = z.infer<typeof updateStoreSchema>;

// Store schemas
export const insertStoreSchema = createInsertSchema(stores).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export const updateStoreSchema = insertStoreSchema.partial();

export const createStoreSchema = z.object({
  name: z.string().min(1, "Store name is required"),
  address: z.string().min(1, "Address is required"),
  telephone: z.string().min(1, "Telephone is required"),
  email: z.string().email("Please enter a valid email address"),
});

// Company schemas
export const insertCompanySchema = createInsertSchema(companies).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export { createCompanySchema, updateCompanySchema, completeOnboardingSchema };

// Company types
export type Company = typeof companies.$inferSelect;
export type InsertCompany = z.infer<typeof insertCompanySchema>;
export type CreateCompanyData = z.infer<typeof createCompanySchema>;
export type UpdateCompanyData = z.infer<typeof updateCompanySchema>;
export type CompleteOnboardingData = z.infer<typeof completeOnboardingSchema>;

// Multi-tenancy schemas and types
export const tenantSchema = createInsertSchema(tenants).omit({
  blogSubdomain: true,
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const createTenantSchema = z.object({
  name: z.string().min(1, "Organization name is required"),
  slug: z.string().min(1, "Organization identifier is required").regex(/^[a-z0-9-]+$/, "Only lowercase letters, numbers, and hyphens allowed"),
  domain: z.string().optional(),
  maxUsers: z.number().default(10),
});

export const updateTenantSchema = z.object({
  name: z.string().min(1, "Organization name is required"),
  domain: z.string().optional(),
  isActive: z.boolean(),
  maxUsers: z.number().min(1),
});


// Form schemas
export const createFormSchema = z.object({
  title: z.string().min(1, "Form title is required"),
  description: z.string().optional(),
  category: z.enum(['intake', 'survey']).default('intake'),
  formData: z.string().min(1, "Form structure is required"),
  theme: z.string().default('modern'),
});

export const updateFormSchema = z.object({
  title: z.string().min(1, "Form title is required"),
  description: z.string().optional(),
  category: z.enum(['intake', 'survey']).optional(),
  formData: z.string().min(1, "Form structure is required"),
  theme: z.string(),
  isActive: z.boolean(),
});

export const submitFormResponseSchema = z.object({
  formId: z.string(),
  responseData: z.string(),
  ipAddress: z.string().optional(),
  userAgent: z.string().optional(),
});

// Multi-tenancy types
export type Tenant = typeof tenants.$inferSelect;
export type InsertTenant = z.infer<typeof tenantSchema>;
export type CreateTenantData = z.infer<typeof createTenantSchema>;
export type UpdateTenantData = z.infer<typeof updateTenantSchema>;

// Form types
export type Form = typeof forms.$inferSelect;
export type InsertForm = typeof forms.$inferInsert;
export type CreateFormData = z.infer<typeof createFormSchema>;
export type UpdateFormData = z.infer<typeof updateFormSchema>;
export type FormResponse = typeof formResponses.$inferSelect;
export type InsertFormResponse = typeof formResponses.$inferInsert;
export type SubmitFormResponseData = z.infer<typeof submitFormResponseSchema>;

// Extended types for tenant-aware operations
export interface UserWithTenant extends User {
  tenant: Tenant;
}

export interface FormWithDetails extends Form {
  user: User;
  tenant: Tenant;
  responseCount: number;
}

export interface RefreshTokenInfo {
  expiresAt: string;
  timeLeft: number;
  days: number;
  hours: number;
  minutes: number;
  isExpired: boolean;
}

// Shop schemas
export const insertShopSchema = createInsertSchema(shops, { language: contentLanguageSchema.nullish() }).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const createShopSchema = z.object({
  name: z.string().min(1, "Shop name is required"),
  description: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  country: z.string().default('United States'),
  language: contentLanguageSchema.nullish(),
  phone: z.string().min(1, "Phone is required"),
  email: z.string().email("Please enter a valid email address"),
  website: z.string().url("Please enter a valid website URL").optional().or(z.literal("")),
  managerId: z.string().optional().nullable(),
  operatingHours: z.string().optional(),
  status: z.enum(['active', 'inactive', 'maintenance']).default('active'),
  category: z.string().optional(),
  tags: z.array(z.string()).optional(),
  socialMedia: z.string().optional(),
  settings: z.string().optional(),
});

export const updateShopSchema = z.object({
  name: z.string().min(1, "Shop name is required"),
  description: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  country: z.string(),
  language: contentLanguageSchema.nullish(),
  phone: z.string().min(1, "Phone is required"),
  email: z.string().email("Please enter a valid email address"),
  website: z.string().url("Please enter a valid website URL").optional().or(z.literal("")),
  managerId: z.string().optional().nullable(),
  operatingHours: z.string().optional(),
  status: z.enum(['active', 'inactive', 'maintenance']),
  category: z.string().optional(),
  tags: z.array(z.string()).optional(),
  socialMedia: z.string().optional(),
  settings: z.string().optional(),
  isActive: z.boolean(),
});

// Shop types
export type Shop = typeof shops.$inferSelect;
export type InsertShop = z.infer<typeof insertShopSchema>;
export type CreateShopData = z.infer<typeof createShopSchema>;
export type UpdateShopData = z.infer<typeof updateShopSchema>;

export interface ShopWithManager extends Shop {
  manager?: User;
}

export interface ShopFilters {
  search?: string;
  status?: 'active' | 'inactive' | 'maintenance' | 'all';
  category?: string;
  managerId?: string;
}

// Email contact relations
export const emailContactRelations = relations(emailContacts, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [emailContacts.tenantId],
    references: [tenants.id],
  }),
  listMemberships: many(contactListMemberships),
  tagAssignments: many(contactTagAssignments),
  activities: many(emailActivity),
  customFieldValues: many(contactCustomFieldValues),
}));

export const emailListRelations = relations(emailLists, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [emailLists.tenantId],
    references: [tenants.id],
  }),
  memberships: many(contactListMemberships),
}));

export const contactTagRelations = relations(contactTags, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [contactTags.tenantId],
    references: [tenants.id],
  }),
  assignments: many(contactTagAssignments),
}));

export const contactListMembershipRelations = relations(contactListMemberships, ({ one }) => ({
  tenant: one(tenants, {
    fields: [contactListMemberships.tenantId],
    references: [tenants.id],
  }),
  contact: one(emailContacts, {
    fields: [contactListMemberships.contactId],
    references: [emailContacts.id],
  }),
  list: one(emailLists, {
    fields: [contactListMemberships.listId],
    references: [emailLists.id],
  }),
}));

export const contactTagAssignmentRelations = relations(contactTagAssignments, ({ one }) => ({
  tenant: one(tenants, {
    fields: [contactTagAssignments.tenantId],
    references: [tenants.id],
  }),
  contact: one(emailContacts, {
    fields: [contactTagAssignments.contactId],
    references: [emailContacts.id],
  }),
  tag: one(contactTags, {
    fields: [contactTagAssignments.tagId],
    references: [contactTags.id],
  }),
}));

export const segmentListRelations = relations(segmentLists, ({ one }) => ({
  tenant: one(tenants, {
    fields: [segmentLists.tenantId],
    references: [tenants.id],
  }),
}));

export const emailActivityRelations = relations(emailActivity, ({ one }) => ({
  tenant: one(tenants, {
    fields: [emailActivity.tenantId],
    references: [tenants.id],
  }),
  contact: one(emailContacts, {
    fields: [emailActivity.contactId],
    references: [emailContacts.id],
  }),
  campaign: one(campaigns, {
    fields: [emailActivity.campaignId],
    references: [campaigns.id],
  }),
  newsletter: one(newsletters, {
    fields: [emailActivity.newsletterId],
    references: [newsletters.id],
  }),
}));

export const bouncedEmailRelations = relations(bouncedEmails, ({ one }) => ({
  sourceTenant: one(tenants, {
    fields: [bouncedEmails.sourceTenantId],
    references: [tenants.id],
  }),
  sourceNewsletter: one(newsletters, {
    fields: [bouncedEmails.sourceNewsletterId],
    references: [newsletters.id],
  }),
  sourceCampaign: one(campaigns, {
    fields: [bouncedEmails.sourceCampaignId],
    references: [campaigns.id],
  }),
}));

// New split table relations
export const emailSendsRelations = relations(emailSends, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [emailSends.tenantId],
    references: [tenants.id],
  }),
  contact: one(emailContacts, {
    fields: [emailSends.contactId],
    references: [emailContacts.id],
  }),
  campaign: one(campaigns, {
    fields: [emailSends.campaignId],
    references: [campaigns.id],
  }),
  newsletter: one(newsletters, {
    fields: [emailSends.newsletterId],
    references: [newsletters.id],
  }),
  content: one(emailContent),
  events: many(emailEvents),
}));

export const emailContentRelations = relations(emailContent, ({ one, many }) => ({
  emailSend: one(emailSends, {
    fields: [emailContent.emailSendId],
    references: [emailSends.id],
  }),
}));

export const emailEventsRelations = relations(emailEvents, ({ one }) => ({
  send: one(emailSends, {
    fields: [emailEvents.emailSendId],
    references: [emailSends.id],
  }),
}));

// Email contact schemas
export const createEmailContactSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  status: z.enum(['active', 'unsubscribed', 'bounced', 'pending']).default('active'),
  tags: z.array(z.string()).optional(),
  lists: z.array(z.string()).optional(),
  birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Birthday must be in YYYY-MM-DD format").optional(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be in YYYY-MM-DD format").nullable().optional(),
  birthdayEmailEnabled: z.boolean().default(false),
  consentGiven: z.boolean().refine(val => val === true, {
    message: "You must acknowledge consent before adding this contact"
  }),
  consentMethod: z.string().default('manual_add'),
  // Address fields
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  country: z.string().optional(),
  // Contact fields
  phoneNumber: z.string().optional(),
  preferredLanguage: z.string().min(2).max(10).optional(),
});

export const updateEmailContactSchema = z.object({
  email: z.string().email("Please enter a valid email address").optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  status: z.enum(['active', 'unsubscribed', 'bounced', 'pending']).optional(),
  emailsOpened: z.number().optional(),
  lastActivity: z.date().optional(),
  birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Birthday must be in YYYY-MM-DD format").optional(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be in YYYY-MM-DD format").nullable().optional(),
  birthdayEmailEnabled: z.boolean().optional(),
  // Address fields
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  country: z.string().optional(),
  // Contact fields
  phoneNumber: z.string().optional(),
  preferredLanguage: z.string().min(2).max(10).optional(),
});

export const createEmailListSchema = z.object({
  name: z.string().min(1, "List name is required"),
  description: z.string().optional(),
});

export const createContactTagSchema = z.object({
  name: z.string().min(1, "Tag name is required"),
  color: z.string().default('#3B82F6'),
});

// Email contact types
export type EmailContact = typeof emailContacts.$inferSelect;
export type InsertEmailContact = typeof emailContacts.$inferInsert;
export type CreateEmailContactData = z.infer<typeof createEmailContactSchema>;
export type UpdateEmailContactData = z.infer<typeof updateEmailContactSchema>;

export type EmailList = typeof emailLists.$inferSelect;
export type InsertEmailList = typeof emailLists.$inferInsert;
export type CreateEmailListData = z.infer<typeof createEmailListSchema>;

export type ContactTag = typeof contactTags.$inferSelect;
export type InsertContactTag = typeof contactTags.$inferInsert;
export type CreateContactTagData = z.infer<typeof createContactTagSchema>;

export type ContactListMembership = typeof contactListMemberships.$inferSelect;
export type ContactTagAssignment = typeof contactTagAssignments.$inferSelect;

// Segment list types and schemas
export const createSegmentListSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  type: z.enum(['all', 'selected', 'tags']),
  selectedContactIds: z.array(z.string()).default([]),
  selectedTagIds: z.array(z.string()).default([]),
  isUniversal: z.boolean().default(false),
  selectedShopIds: z.array(z.string()).default([]),
});

export const updateSegmentListSchema = createSegmentListSchema.partial();

export type SegmentList = typeof segmentLists.$inferSelect;
export type InsertSegmentList = typeof segmentLists.$inferInsert;
export type CreateSegmentListData = z.infer<typeof createSegmentListSchema>;
export type UpdateSegmentListData = z.infer<typeof updateSegmentListSchema>;

// Email activity types and schemas
export const createEmailActivitySchema = z.object({
  contactId: z.string().uuid(),
  campaignId: z.string().uuid().optional(),
  newsletterId: z.string().uuid().optional(),
  activityType: z.enum(['queued', 'sent', 'delivered', 'opened', 'clicked', 'bounced', 'complained', 'unsubscribed']),
  activityData: z.string().optional(),
  userAgent: z.string().optional(),
  ipAddress: z.string().optional(),
  webhookId: z.string().optional(),
  webhookData: z.string().optional(),
  occurredAt: z.date(),
});

export const insertEmailActivitySchema = createInsertSchema(emailActivity).omit({
  id: true,
  tenantId: true,
  createdAt: true,
});

export type EmailActivity = typeof emailActivity.$inferSelect;
export type InsertEmailActivity = z.infer<typeof insertEmailActivitySchema>;
export type CreateEmailActivityData = z.infer<typeof createEmailActivitySchema>;

// New split table types and schemas
export const createEmailSendSchema = z.object({
  contactId: z.string().uuid(),
  campaignId: z.string().uuid().optional(),
  newsletterId: z.string().uuid().optional(),
  contentId: z.string().uuid(),
  provider: z.enum(['resend', 'sendgrid', 'mailgun', 'ses']),
  providerId: z.string(),
  status: z.enum(['pending', 'sent', 'delivered', 'failed', 'bounced']).default('pending'),
  sentAt: z.date().optional(),
  deliveredAt: z.date().optional(),
  failedAt: z.date().optional(),
  errorMessage: z.string().optional(),
  metadata: z.string().optional(),
});

export const createEmailContentSchema = z.object({
  subject: z.string().min(1, "Subject is required"),
  htmlContent: z.string().min(1, "HTML content is required"),
  textContent: z.string().optional(),
  templateId: z.string().optional(),
  templateData: z.string().optional(),
  attachments: z.string().optional(),
});

export const createEmailEventSchema = z.object({
  sendId: z.string().uuid(),
  eventType: z.enum(['sent', 'delivered', 'opened', 'clicked', 'bounced', 'complained', 'unsubscribed']),
  eventData: z.string().optional(),
  userAgent: z.string().optional(),
  ipAddress: z.string().optional(),
  webhookId: z.string().optional(),
  webhookData: z.string().optional(),
  occurredAt: z.date(),
});

export const insertEmailSendSchema = createInsertSchema(emailSends).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertEmailContentSchema = createInsertSchema(emailContent).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertEmailEventSchema = createInsertSchema(emailEvents).omit({
  id: true,
  createdAt: true,
});

export type EmailSend = typeof emailSends.$inferSelect;
export type InsertEmailSend = z.infer<typeof insertEmailSendSchema>;
export type CreateEmailSendData = z.infer<typeof createEmailSendSchema>;

export type EmailContent = typeof emailContent.$inferSelect;
export type InsertEmailContent = z.infer<typeof insertEmailContentSchema>;
export type CreateEmailContentData = z.infer<typeof createEmailContentSchema>;

export type EmailEvent = typeof emailEvents.$inferSelect;
export type InsertEmailEvent = z.infer<typeof insertEmailEventSchema>;
export type CreateEmailEventData = z.infer<typeof createEmailEventSchema>;

// Extended types for the new split tables
export interface EmailSendWithDetails extends EmailSend {
  contact: EmailContact;
  content: EmailContent;
  campaign?: Campaign;
  newsletter?: Newsletter;
  events?: EmailEvent[];
}

export interface EmailContentWithSends extends EmailContent {
  sends: EmailSend[];
}

// Extended types for email contacts
export interface EmailContactWithDetails extends EmailContact {
  tags: ContactTag[];
  lists: EmailList[];
  activities?: EmailActivity[];
}

export interface EmailListWithCount extends EmailList {
  count: number;
}

export interface ContactTagWithCount extends ContactTag {
  contactCount: number;
}

export interface ContactFilters {
  search?: string;
  status?: 'active' | 'unsubscribed' | 'bounced' | 'pending' | 'all';
  listId?: string;
  tagId?: string;
}

// Newsletter relations
export const newsletterRelations = relations(newsletters, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [newsletters.tenantId],
    references: [tenants.id],
  }),
  shop: one(shops, {
    fields: [newsletters.shopId],
    references: [shops.id],
  }),
  user: one(betterAuthUser, {
    fields: [newsletters.userId],
    references: [betterAuthUser.id],
  }),
  reviewer: one(betterAuthUser, {
    fields: [newsletters.reviewerId],
    references: [betterAuthUser.id],
    relationName: 'newsletterReviewer',
  }),
  taskStatuses: many(newsletterTaskStatus),
  reactions: many(newsletterReactions),
  translations: many(newsletterTranslations),
}));

export const newsletterTranslationsRelations = relations(newsletterTranslations, ({ one }) => ({
  newsletter: one(newsletters, {
    fields: [newsletterTranslations.newsletterId],
    references: [newsletters.id],
  }),
  tenant: one(tenants, {
    fields: [newsletterTranslations.tenantId],
    references: [tenants.id],
  }),
}));

export const newsletterTaskStatusRelations = relations(newsletterTaskStatus, ({ one }) => ({
  newsletter: one(newsletters, {
    fields: [newsletterTaskStatus.newsletterId],
    references: [newsletters.id],
  }),
  tenant: one(tenants, {
    fields: [newsletterTaskStatus.tenantId],
    references: [tenants.id],
  }),
}));

export const newsletterReactionsRelations = relations(newsletterReactions, ({ one }) => ({
  newsletter: one(newsletters, {
    fields: [newsletterReactions.newsletterId],
    references: [newsletters.id],
  }),
  tenant: one(tenants, {
    fields: [newsletterReactions.tenantId],
    references: [tenants.id],
  }),
}));

export const newsletterReviewerSettingsRelations = relations(newsletterReviewerSettings, ({ one }) => ({
  tenant: one(tenants, {
    fields: [newsletterReviewerSettings.tenantId],
    references: [tenants.id],
  }),
  reviewer: one(betterAuthUser, {
    fields: [newsletterReviewerSettings.reviewerId],
    references: [betterAuthUser.id],
  }),
}));

// Newsletter schemas
export const createNewsletterSchema = z.object({
  emailType: z.enum(['newsletter', 'promotion', 'advertise']).default('newsletter').catch('newsletter'),
  title: z.string().min(1, "Title is required"),
  subject: z.string().min(1, "Subject is required"),
  content: z.string().optional().default(''),
  puckData: z.string().optional(),
  scheduledAt: z.union([z.string(), z.date()]).optional().nullable(),
  recipientType: z.enum(['all', 'selected', 'tags']).default('all'),
  selectedContactIds: z.array(z.string()).optional(),
  selectedTagIds: z.array(z.string()).optional(),
  reactionsEnabled: z.boolean().optional().default(true),
  publishToBlog: z.boolean().optional().default(true),
  // status is always 'draft' on create — removed from schema to prevent
  // clients from creating newsletters in 'pending_review' or 'scheduled' state.
  // reviewerId and requiresReviewerApproval are set by the submit-for-review endpoint.
});

export const updateNewsletterSchema = z.object({
  title: z.string().min(1, "Title is required").optional(),
  subject: z.string().min(1, "Subject is required").optional(),
  content: z.string().optional(),
  puckData: z.string().optional(),
  // Only allow statuses a user can set directly; 'sending'/'sent'/'pending_review'/'scheduled'
  // are managed by dedicated endpoints (send, schedule, submit-for-review).
  status: z.enum(['draft', 'ready_to_send']).optional(),
  scheduledAt: z.union([z.string(), z.date()]).optional().nullable(),
  recipientType: z.enum(['all', 'selected', 'tags']).optional(),
  selectedContactIds: z.array(z.string()).optional(),
  selectedTagIds: z.array(z.string()).optional(),
  reactionsEnabled: z.boolean().optional(),
  publishToBlog: z.boolean().optional(),
  // Review fields (reviewStatus, reviewerId, requiresReviewerApproval, reviewNotes),
  // analytics counters (recipientCount, openCount, etc.), sentAt, publishedAt, and
  // webSlug are system-managed and intentionally excluded to prevent client-side
  // manipulation of approval workflow and metrics.
});

export const insertNewsletterSchema = createInsertSchema(newsletters).omit({
  id: true,
  tenantId: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
});

// Newsletter types
export type Newsletter = typeof newsletters.$inferSelect;
export type InsertNewsletter = z.infer<typeof insertNewsletterSchema>;
export type CreateNewsletterData = z.infer<typeof createNewsletterSchema>;
export type UpdateNewsletterData = z.infer<typeof updateNewsletterSchema>;

// Newsletter Task Status schemas
export const createNewsletterTaskStatusSchema = z.object({
  taskType: z.enum(['validation', 'processing', 'sending', 'analytics']),
  taskName: z.string().min(1, "Task name is required"),
  status: z.enum(['pending', 'running', 'completed', 'failed']).default('pending'),
  progress: z.number().int().min(0).max(100).default(0),
  details: z.string().optional(),
  errorMessage: z.string().optional(),
  metadata: z.string().optional(),
});

export const updateNewsletterTaskStatusSchema = z.object({
  status: z.enum(['pending', 'running', 'completed', 'failed']).optional(),
  progress: z.number().int().min(0).max(100).optional(),
  startedAt: z.date().optional(),
  completedAt: z.date().optional(),
  duration: z.number().int().nonnegative().optional(),
  details: z.string().optional(),
  errorMessage: z.string().optional(),
  metadata: z.string().optional(),
});

export const insertNewsletterTaskStatusSchema = createInsertSchema(newsletterTaskStatus).omit({
  id: true,
  tenantId: true,
  newsletterId: true,
  createdAt: true,
  updatedAt: true,
});

// Newsletter Task Status types
export type NewsletterTaskStatus = typeof newsletterTaskStatus.$inferSelect;
export type InsertNewsletterTaskStatus = z.infer<typeof insertNewsletterTaskStatusSchema>;
export type CreateNewsletterTaskStatusData = z.infer<typeof createNewsletterTaskStatusSchema>;
export type UpdateNewsletterTaskStatusData = z.infer<typeof updateNewsletterTaskStatusSchema>;

// Campaign relations
export const campaignRelations = relations(campaigns, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [campaigns.tenantId],
    references: [tenants.id],
  }),
  user: one(betterAuthUser, {
    fields: [campaigns.userId],
    references: [betterAuthUser.id],
  }),
  reviewer: one(betterAuthUser, {
    fields: [campaigns.reviewerId],
    references: [betterAuthUser.id],
  }),
  campaignNewsletters: many(campaignNewsletters),
  campaignForms: many(campaignForms),
}));

// Campaign-Newsletter junction relations
export const campaignNewsletterRelations = relations(campaignNewsletters, ({ one }) => ({
  campaign: one(campaigns, {
    fields: [campaignNewsletters.campaignId],
    references: [campaigns.id],
  }),
  newsletter: one(newsletters, {
    fields: [campaignNewsletters.newsletterId],
    references: [newsletters.id],
  }),
}));

// Campaign-Form junction relations
export const campaignFormRelations = relations(campaignForms, ({ one }) => ({
  campaign: one(campaigns, {
    fields: [campaignForms.campaignId],
    references: [campaigns.id],
  }),
  form: one(forms, {
    fields: [campaignForms.formId],
    references: [forms.id],
  }),
}));

// Campaign schemas
export const createCampaignSchema = z.object({
  name: z.string().min(1, "Campaign name is required"),
  description: z.string().optional(),
  type: z.enum(['email', 'sms', 'push', 'social', 'intake_form']).default('email'),
  status: z.enum(['draft', 'active', 'paused', 'completed', 'cancelled']).default('draft'),
  budget: z.number().positive("Budget must be positive").optional(),
  currency: z.string().default('USD'),
  startDate: z.date().optional(),
  endDate: z.date().optional(),
  targetAudience: z.string().optional(),
  goals: z.array(z.string()).optional(),
  kpis: z.string().optional(),
  settings: z.string().optional(),
  requiresReviewerApproval: z.boolean().default(false),
  reviewerId: z.string().optional(),
  newsletterIds: z.array(z.string()).optional(),
  formIds: z.array(z.string()).optional(),
});

export const updateCampaignSchema = z.object({
  name: z.string().min(1, "Campaign name is required").optional(),
  description: z.string().optional(),
  type: z.enum(['email', 'sms', 'push', 'social', 'intake_form']).optional(),
  status: z.enum(['draft', 'active', 'paused', 'completed', 'cancelled']).optional(),
  budget: z.number().positive("Budget must be positive").optional(),
  currency: z.string().optional(),
  startDate: z.date().optional(),
  endDate: z.date().optional(),
  targetAudience: z.string().optional(),
  goals: z.array(z.string()).optional(),
  kpis: z.string().optional(),
  settings: z.string().optional(),
  requiresReviewerApproval: z.boolean().optional(),
  reviewerId: z.string().optional(),
  reviewStatus: z.enum(['pending', 'approved', 'rejected']).optional(),
  reviewNotes: z.string().optional(),
  isActive: z.boolean().optional(),
  newsletterIds: z.array(z.string()).optional(),
  formIds: z.array(z.string()).optional(),
});

export const insertCampaignSchema = createInsertSchema(campaigns).omit({
  id: true,
  tenantId: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
});

// Campaign types
export type Campaign = typeof campaigns.$inferSelect;
export type InsertCampaign = z.infer<typeof insertCampaignSchema>;
export type CreateCampaignData = z.infer<typeof createCampaignSchema>;
export type UpdateCampaignData = z.infer<typeof updateCampaignSchema>;
export type CampaignNewsletter = typeof campaignNewsletters.$inferSelect;
export type CampaignForm = typeof campaignForms.$inferSelect;

export interface NewsletterWithUser extends Newsletter {
  user: User;
  shop?: { id: string; name: string } | null;
  // API transformation fields for unique/total opens
  opens?: number; // Unique opens (primary metric)
  totalOpens?: number; // Total opens (includes repeats)
}

// Newsletter reaction types
export const NEWSLETTER_REACTION_TYPES = ['love_it', 'liked_it', 'cool', 'dont_agree', 'dislike'] as const;
export type NewsletterReactionType = typeof NEWSLETTER_REACTION_TYPES[number];
export type NewsletterReaction = typeof newsletterReactions.$inferSelect;

// Bounced emails schemas
export const createBouncedEmailSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  bounceType: z.enum(['hard', 'soft', 'complaint']).default('hard'),
  bounceReason: z.string().optional(),
  bounceSubType: z.string().optional(),
  firstBouncedAt: z.date(),
  lastBouncedAt: z.date(),
  bounceCount: z.number().int().positive().default(1),
  sourceTenantId: z.string().uuid().optional(),
  sourceNewsletterId: z.string().uuid().optional(),
  sourceCampaignId: z.string().uuid().optional(),
  webhookId: z.string().optional(),
  webhookData: z.string().optional(),
  suppressionReason: z.string().optional(),
  lastAttemptedAt: z.date().optional(),
});

export const updateBouncedEmailSchema = z.object({
  bounceType: z.enum(['hard', 'soft', 'complaint']).optional(),
  bounceReason: z.string().optional(),
  bounceSubType: z.string().optional(),
  lastBouncedAt: z.date().optional(),
  bounceCount: z.number().int().positive().optional(),
  isActive: z.boolean().optional(),
  suppressionReason: z.string().optional(),
  lastAttemptedAt: z.date().optional(),
});

export const insertBouncedEmailSchema = createInsertSchema(bouncedEmails).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Bounced emails types
export type BouncedEmail = typeof bouncedEmails.$inferSelect;
export type InsertBouncedEmail = z.infer<typeof insertBouncedEmailSchema>;
export type CreateBouncedEmailData = z.infer<typeof createBouncedEmailSchema>;
export type UpdateBouncedEmailData = z.infer<typeof updateBouncedEmailSchema>;

// Birthday settings table for managing birthday email campaigns
export const birthdaySettings = pgTable("birthday_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  enabled: boolean("enabled").default(false),
  emailTemplate: text("email_template").default('default'), // Email template to use
  segmentFilter: text("segment_filter").default('all'), // Which contacts to include
  customMessage: text("custom_message").default(''), // Custom birthday message
  customThemeData: text("custom_theme_data"), // JSON data for custom theme
  promotionId: varchar("promotion_id").references(() => promotions.id, { onDelete: 'set null' }), // Optional promotion to include in birthday emails
  splitPromotionalEmail: boolean("split_promotional_email").default(false), // Send promotion as separate email for better deliverability
  disabledHolidays: text("disabled_holidays").array(), // Array of disabled holiday IDs (e.g., ['valentine', 'stpatrick'])
  ageCardGroups: text("age_card_groups").array().notNull().default(sql`'{}'::text[]`), // Age groups with their own card (see shared/ageCards.ts)
  senderName: text("sender_name").default(''), // Sender name for birthday emails
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const eCardSettings = pgTable("e_card_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  enabled: boolean("enabled").default(false),
  emailTemplate: text("email_template").default('default'), // Email template to use
  customMessage: text("custom_message").default(''), // Custom e-card message
  customThemeData: text("custom_theme_data"), // JSON data for custom themes (separate from birthday cards)
  senderName: text("sender_name").default(''), // Sender name for e-cards
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Master email design settings for tenant-wide email branding
export const masterEmailDesign = pgTable("master_email_design", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().unique().references(() => tenants.id, { onDelete: 'cascade' }),
  companyName: text("company_name").default(''),
  headerMode: text("header_mode").default('logo'), // 'logo' | 'banner'
  logoUrl: text("logo_url"),
  logoSize: text("logo_size").default('medium'), // small | medium | large | xlarge
  logoAlignment: text("logo_alignment").default('center'), // left | center | right
  bannerUrl: text("banner_url"),
  showCompanyName: text("show_company_name").default('true'), // 'true' | 'false'
  primaryColor: text("primary_color").default('#3B82F6'),
  secondaryColor: text("secondary_color").default('#1E40AF'),
  accentColor: text("accent_color").default('#10B981'),
  fontFamily: text("font_family").default('Arial, sans-serif'),
  headerText: text("header_text"),
  footerText: text("footer_text"),
  socialLinks: text("social_links"), // JSON: { facebook, twitter, instagram, linkedin }
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Master email design relations
export const masterEmailDesignRelations = relations(masterEmailDesign, ({ one }) => ({
  tenant: one(tenants, {
    fields: [masterEmailDesign.tenantId],
    references: [tenants.id],
  }),
}));

// Master email design types
export type MasterEmailDesign = typeof masterEmailDesign.$inferSelect;
export type InsertMasterEmailDesign = typeof masterEmailDesign.$inferInsert;

export const birthdayUnsubscribeTokens = pgTable("birthday_unsubscribe_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  contactId: varchar("contact_id").notNull().references(() => emailContacts.id, { onDelete: 'cascade' }),
  token: text("token").notNull().unique(),
  used: boolean("used").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  usedAt: timestamp("used_at"),
});

// Extended types for bounced emails with relations
export interface BouncedEmailWithDetails extends BouncedEmail {
  sourceTenant?: Tenant;
  sourceNewsletter?: Newsletter;
  sourceCampaign?: Campaign;
}

export interface BouncedEmailFilters {
  search?: string;
  bounceType?: 'hard' | 'soft' | 'complaint' | 'all';
  isActive?: boolean;
  tenantId?: string;
}

// Tenant Limits schemas and types
export const createTenantLimitsSchema = z.object({
  maxShops: z.number().int().positive().optional(),
  maxUsers: z.number().int().positive().optional(),
  maxStorageGb: z.number().int().positive().optional(),
  customLimits: z.string().default('{}'),
  overrideReason: z.string().optional(),
  expiresAt: z.date().optional(),
});

export const updateTenantLimitsSchema = z.object({
  maxShops: z.number().int().positive().optional(),
  maxUsers: z.number().int().positive().optional(),
  maxStorageGb: z.number().int().positive().optional(),
  customLimits: z.string().optional(),
  overrideReason: z.string().optional(),
  expiresAt: z.date().optional(),
  isActive: z.boolean().optional(),
});

export const insertTenantLimitsSchema = createInsertSchema(tenantLimits).omit({
  id: true,
  tenantId: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
});

export type TenantLimits = typeof tenantLimits.$inferSelect;
export type InsertTenantLimits = z.infer<typeof insertTenantLimitsSchema>;
export type CreateTenantLimitsData = z.infer<typeof createTenantLimitsSchema>;
export type UpdateTenantLimitsData = z.infer<typeof updateTenantLimitsSchema>;

// Shop Limit Events schemas and types
export const createShopLimitEventSchema = z.object({
  eventType: z.enum(['limit_reached', 'limit_exceeded', 'limit_increased', 'limit_decreased', 'shop_created', 'shop_deleted']),
  shopCount: z.number().int().nonnegative(),
  limitValue: z.number().int().positive().optional(),
  subscriptionPlanId: z.string().uuid().optional(),
  customLimitId: z.string().uuid().optional(),
  metadata: z.string().default('{}'),
});

export const insertShopLimitEventSchema = createInsertSchema(shopLimitEvents).omit({
  id: true,
  tenantId: true,
  createdAt: true,
});

export type ShopLimitEvent = typeof shopLimitEvents.$inferSelect;
export type InsertShopLimitEvent = z.infer<typeof insertShopLimitEventSchema>;
export type CreateShopLimitEventData = z.infer<typeof createShopLimitEventSchema>;

// Enhanced shop limits interface
export interface EnhancedShopLimits {
  currentShops: number;
  maxShops: number | null;
  canAddShop: boolean;
  planName: string;
  isCustomLimit: boolean;
  customLimitReason?: string;
  expiresAt?: Date;
  remainingShops?: number;
}

// Tenant limits with relationships
export interface TenantLimitsWithDetails extends TenantLimits {
  createdByUser?: User;
  tenant?: Tenant;
}

// Shop limit event types
export type ShopLimitEventType = 'limit_reached' | 'limit_exceeded' | 'limit_increased' | 'limit_decreased' | 'shop_created' | 'shop_deleted';

// Enhanced shop limit filters
export interface ShopLimitFilters {
  tenantId?: string;
  eventType?: ShopLimitEventType;
  fromDate?: Date;
  toDate?: Date;
  includeMetadata?: boolean;
}

// Birthday settings relations
export const birthdaySettingsRelations = relations(birthdaySettings, ({ one }) => ({
  tenant: one(tenants, {
    fields: [birthdaySettings.tenantId],
    references: [tenants.id],
  }),
  promotion: one(promotions, {
    fields: [birthdaySettings.promotionId],
    references: [promotions.id],
  }),
}));

export const eCardSettingsRelations = relations(eCardSettings, ({ one }) => ({
  tenant: one(tenants, {
    fields: [eCardSettings.tenantId],
    references: [tenants.id],
  }),
}));

// Birthday settings schemas
export const createBirthdaySettingsSchema = z.object({
  enabled: z.boolean().default(false),
  emailTemplate: z.string().default('default'),
  segmentFilter: z.string().default('all'),
  customMessage: z.string().default(''),
  senderName: z.string().default(''),
  promotionId: z.string().optional(),
});

export const updateBirthdaySettingsSchema = z.object({
  enabled: z.boolean().optional(),
  emailTemplate: z.string().optional(),
  segmentFilter: z.string().optional(),
  customMessage: z.string().optional(),
  senderName: z.string().optional(),
  promotionId: z.string().optional(),
});

export const insertBirthdaySettingsSchema = createInsertSchema(birthdaySettings).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

// Birthday settings types
export type BirthdaySettings = typeof birthdaySettings.$inferSelect;
export type InsertBirthdaySettings = z.infer<typeof insertBirthdaySettingsSchema>;
export type CreateBirthdaySettingsData = z.infer<typeof createBirthdaySettingsSchema>;
export type UpdateBirthdaySettingsData = z.infer<typeof updateBirthdaySettingsSchema>;

// E-Card settings schemas
export const createECardSettingsSchema = z.object({
  enabled: z.boolean().default(false),
  emailTemplate: z.string().default('default'),
  customMessage: z.string().default(''),
  senderName: z.string().default(''),
});

export const updateECardSettingsSchema = z.object({
  enabled: z.boolean().optional(),
  emailTemplate: z.string().optional(),
  customMessage: z.string().optional(),
  senderName: z.string().optional(),
  customThemeData: z.string().optional(),
});

export const insertECardSettingsSchema = createInsertSchema(eCardSettings).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

// E-Card settings types
export type ECardSettings = typeof eCardSettings.$inferSelect;
export type InsertECardSettings = z.infer<typeof insertECardSettingsSchema>;
export type CreateECardSettingsData = z.infer<typeof createECardSettingsSchema>;
export type UpdateECardSettingsData = z.infer<typeof updateECardSettingsSchema>;

// Custom theme data structure for birthday cards
export interface CustomThemeData {
  title: string;
  description?: string;
  message: string;
  signature: string;
  imageUrl?: string | null;
  customImage: boolean;
  imagePosition: { x: number; y: number };
  imageScale: number;
  backgroundGradient?: string;
}

// Custom e-cards table for storing user-created custom holiday/occasion cards
export const customCards = pgTable("custom_cards", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }),
  name: text("name").notNull(), // Card name (e.g., "Mother's Day Card")
  occasionType: text("occasion_type"), // Type of occasion (e.g., "Mother's Day", "Christmas")
  sendDate: text("send_date").notNull(), // Date to send card in YYYY-MM-DD format
  active: boolean("active").default(true), // Whether the card is active/enabled
  cardData: text("card_data").notNull(), // JSON string containing CustomThemeData
  promotionIds: text("promotion_ids").array(), // Array of promotion IDs to attach to this card
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Promotions table for managing promotional content templates
export const promotions = pgTable("promotions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }),
  title: text("title").notNull(),
  description: text("description"),
  content: text("content").notNull(), // HTML content of the promotion
  termsContent: text("terms_content"), // HTML content of the legal terms, shown via a public blog-style page
  type: text("type").notNull().default('newsletter'), // newsletter, survey, birthday, announcement, sale, event
  targetAudience: text("target_audience").notNull().default('all'), // all, subscribers, customers, prospects, vip
  isActive: boolean("is_active").default(true),
  usageCount: integer("usage_count").default(0), // Track how many times this promotion has been used
  maxUses: integer("max_uses"), // Maximum times this promotion can be used (null = unlimited)
  validFrom: timestamp("valid_from"), // Promotion becomes available from this date
  validTo: timestamp("valid_to"), // Promotion expires after this date
  promotionalCodes: text("promotional_codes"), // JSON array of promotional codes
  metadata: text("metadata"), // JSON string for additional settings
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Custom card relations
export const customCardRelations = relations(customCards, ({ one }) => ({
  tenant: one(tenants, {
    fields: [customCards.tenantId],
    references: [tenants.id],
  }),
  user: one(betterAuthUser, {
    fields: [customCards.userId],
    references: [betterAuthUser.id],
  }),
}));

// Promotion relations
export const promotionRelations = relations(promotions, ({ one }) => ({
  tenant: one(tenants, {
    fields: [promotions.tenantId],
    references: [tenants.id],
  }),
  user: one(betterAuthUser, {
    fields: [promotions.userId],
    references: [betterAuthUser.id],
  }),
}));

// Promotion schemas
const promotionDate = z.union([z.date(), z.string().datetime().pipe(z.coerce.date())]);

export const createPromotionSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  description: z.string().optional(),
  content: z.string().min(1, "Content is required"),
  termsContent: z.string().optional(),
  type: z.enum(['newsletter', 'survey', 'birthday', 'announcement', 'sale', 'event']).default('newsletter'),
  targetAudience: z.enum(['all', 'subscribers', 'customers', 'prospects', 'vip']).default('all'),
  isActive: z.boolean().default(true),
  maxUses: z.number().int().positive().max(2147483647).optional(),
  validFrom: promotionDate.optional(),
  validTo: promotionDate.optional(),
  promotionalCodes: z.array(z.string()).optional(),
  metadata: z.string().optional(),
}).refine(data => !data.validFrom || !data.validTo || data.validFrom <= data.validTo, {
  path: ['validTo'], message: "End date must be on or after the start date",
});

export const updatePromotionSchema = z.object({
  title: z.string().min(1, "Title is required").optional(),
  description: z.string().optional(),
  content: z.string().min(1, "Content is required").optional(),
  termsContent: z.string().optional().nullable(),
  type: z.enum(['newsletter', 'survey', 'birthday', 'announcement', 'sale', 'event']).optional(),
  targetAudience: z.enum(['all', 'subscribers', 'customers', 'prospects', 'vip']).optional(),
  isActive: z.boolean().optional(),
  maxUses: z.number().int().positive().max(2147483647).nullish(),
  validFrom: promotionDate.nullish(),
  validTo: promotionDate.nullish(),
  promotionalCodes: z.array(z.string()).optional(),
  metadata: z.string().optional(),
});

export const insertPromotionSchema = createInsertSchema(promotions).omit({
  id: true,
  tenantId: true,
  userId: true,
  usageCount: true,
  createdAt: true,
  updatedAt: true,
});

// Promotion types
export type Promotion = typeof promotions.$inferSelect;
export type InsertPromotion = z.infer<typeof insertPromotionSchema>;
export type CreatePromotionData = z.infer<typeof createPromotionSchema>;
export type UpdatePromotionData = z.infer<typeof updatePromotionSchema>;

// Custom card schemas
export const createCustomCardSchema = z.object({
  name: z.string().min(1, "Card name is required"),
  occasionType: z.string().optional(),
  sendDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Send date must be in YYYY-MM-DD format"),
  active: z.boolean().default(true),
  cardData: z.string().min(1, "Card data is required"), // JSON string
  promotionIds: z.array(z.string()).optional(),
});

export const updateCustomCardSchema = z.object({
  name: z.string().min(1, "Card name is required").optional(),
  occasionType: z.string().optional(),
  sendDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Send date must be in YYYY-MM-DD format").optional(),
  active: z.boolean().optional(),
  cardData: z.string().optional(),
  promotionIds: z.array(z.string()).optional(),
});

export const insertCustomCardSchema = createInsertSchema(customCards).omit({
  id: true,
  tenantId: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
});

// Custom card types
export type CustomCard = typeof customCards.$inferSelect;
export type InsertCustomCard = z.infer<typeof insertCustomCardSchema>;
export type CreateCustomCardData = z.infer<typeof createCustomCardSchema>;
export type UpdateCustomCardData = z.infer<typeof updateCustomCardSchema>;

// Appointments table for managing appointments and reminders
export const appointments = pgTable("appointments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  shopId: varchar("shop_id").references(() => shops.id, { onDelete: 'set null' }),
  customerId: varchar("customer_id").notNull().references(() => emailContacts.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }), // Who created the appointment
  providerId: varchar("provider_id").references(() => betterAuthUser.id, { onDelete: 'set null' }), // User assigned to perform/own this appointment
  title: text("title").notNull(),
  description: text("description"),
  appointmentDate: timestamp("appointment_date").notNull(),
  duration: integer("duration").default(60), // Duration in minutes
  location: text("location"),
  serviceType: text("service_type"), // e.g., "consultation", "meeting", "service"
  status: text("status").notNull().default('scheduled'), // scheduled, confirmed, cancelled, completed, no_show
  notes: text("notes"),
  recurrenceFrequency: text("recurrence_frequency").notNull().default('none'), // none, daily, weekly, monthly
  recurrenceInterval: integer("recurrence_interval").default(1),
  recurrenceCount: integer("recurrence_count"),
  recurrenceEndDate: timestamp("recurrence_end_date"),
  recurrenceSeriesId: text("recurrence_series_id"),
  recurrenceParentId: text("recurrence_parent_id"),
  reminderSent: boolean("reminder_sent").default(false),
  reminderSentAt: timestamp("reminder_sent_at"),
  confirmationReceived: boolean("confirmation_received").default(false),
  confirmationReceivedAt: timestamp("confirmation_received_at"),
  statusChangedBy: text("status_changed_by"), // "Customer" or employee name who confirmed/declined
  confirmationToken: text("confirmation_token"), // Unique token for confirmation links
  declineReason: text("decline_reason"), // Reason provided by customer when declining
  reminderSettings: text("reminder_settings"), // JSON: when to send reminders
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Store an event once and keep each viewer's read state separate.
export const dashboardNotifications = pgTable("dashboard_notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  appointmentId: varchar("appointment_id").references(() => appointments.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("dashboard_notifications_feed_idx").on(table.tenantId, table.kind, table.createdAt, table.id),
  uniqueIndex("dashboard_notifications_appointment_idx").on(table.appointmentId, table.kind),
]);

export const dashboardNotificationReads = pgTable("dashboard_notification_reads", {
  notificationId: uuid("notification_id").notNull().references(() => dashboardNotifications.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => betterAuthUser.id, { onDelete: "cascade" }),
  readAt: timestamp("read_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  primaryKey({ columns: [table.notificationId, table.userId] }),
  index("dashboard_notification_reads_user_idx").on(table.userId),
]);

// Appointment notes table for storing multiple notes per appointment
export const appointmentNotes = pgTable("appointment_notes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  appointmentId: varchar("appointment_id").notNull().references(() => appointments.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }), // Who created the note
  content: text("content").notNull(), // Multiline text content
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Appointment reminders table for tracking reminder history
export const appointmentReminders = pgTable("appointment_reminders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  appointmentId: varchar("appointment_id").notNull().references(() => appointments.id, { onDelete: 'cascade' }),
  customerId: varchar("customer_id").notNull().references(() => emailContacts.id, { onDelete: 'cascade' }),
  reminderType: text("reminder_type").notNull(), // 'email', 'sms', 'push'
  reminderTiming: text("reminder_timing").notNull(), // '5m', '30m', '1h', '5h', '10h', 'custom'
  customMinutesBefore: integer("custom_minutes_before"), // Custom minutes before appointment when reminder should be sent
  scheduledFor: timestamp("scheduled_for").notNull(),
  timezone: text("timezone").default('America/Chicago'), // Timezone for the reminder (IANA timezone identifier)
  inngestEventId: text("inngest_event_id"), // Task queue run ID for tracking/cancellation (Trigger.dev run ID or legacy Inngest event ID)
  sentAt: timestamp("sent_at"),
  status: text("status").notNull().default('pending'), // pending, sent, failed, cancelled
  content: text("content"), // The reminder message content
  errorMessage: text("error_message"), // If failed, what was the error
  metadata: text("metadata"), // JSON for additional data
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Appointment auto-reminder settings (per-tenant toggle for 1-hour-before unconfirmed reminders)
export const appointmentAutoReminderSettings = pgTable("appointment_auto_reminder_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }).unique(),
  enabled: boolean("enabled").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const appointmentAutoReminderSettingsRelations = relations(appointmentAutoReminderSettings, ({ one }) => ({
  tenant: one(tenants, {
    fields: [appointmentAutoReminderSettings.tenantId],
    references: [tenants.id],
  }),
}));

// Newsletter send confirmation settings — per-tenant toggle requiring
// password or 2FA verification before sending a newsletter.
export const newsletterSendConfirmation = pgTable("newsletter_send_confirmation", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }).unique(),
  enabled: boolean("enabled").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const newsletterSendConfirmationRelations = relations(newsletterSendConfirmation, ({ one }) => ({
  tenant: one(tenants, {
    fields: [newsletterSendConfirmation.tenantId],
    references: [tenants.id],
  }),
}));

// Appointment relations
export const appointmentRelations = relations(appointments, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [appointments.tenantId],
    references: [tenants.id],
  }),
  customer: one(emailContacts, {
    fields: [appointments.customerId],
    references: [emailContacts.id],
  }),
  user: one(betterAuthUser, {
    fields: [appointments.userId],
    references: [betterAuthUser.id],
    relationName: "appointmentCreator",
  }),
  provider: one(betterAuthUser, {
    fields: [appointments.providerId],
    references: [betterAuthUser.id],
    relationName: "appointmentProvider",
  }),
  reminders: many(appointmentReminders),
  notes: many(appointmentNotes),
}));

// Appointment notes relations
export const appointmentNoteRelations = relations(appointmentNotes, ({ one }) => ({
  tenant: one(tenants, {
    fields: [appointmentNotes.tenantId],
    references: [tenants.id],
  }),
  appointment: one(appointments, {
    fields: [appointmentNotes.appointmentId],
    references: [appointments.id],
  }),
  user: one(betterAuthUser, {
    fields: [appointmentNotes.userId],
    references: [betterAuthUser.id],
  }),
}));

export const appointmentReminderRelations = relations(appointmentReminders, ({ one }) => ({
  tenant: one(tenants, {
    fields: [appointmentReminders.tenantId],
    references: [tenants.id],
  }),
  appointment: one(appointments, {
    fields: [appointmentReminders.appointmentId],
    references: [appointments.id],
  }),
  customer: one(emailContacts, {
    fields: [appointmentReminders.customerId],
    references: [emailContacts.id],
  }),
}));

// ─── User Availability (provider scheduling) ─────────────────────────────────
// Per-user availability powering the appointments UI and the future public
// booking page. Weekly recurring hours are stored as a JSON string (mirrors
// shops.operatingHours); date-specific exceptions live in
// user_availability_overrides. One row per user (global, not per-shop).
export const userAvailability = pgTable("user_availability", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }),
  // JSON string: array of 7 { day:0..6 (0=Sun), enabled, ranges:[{start:"HH:MM", end:"HH:MM"}] }
  weeklyHours: text("weekly_hours"),
  timezone: text("timezone").notNull().default('America/Chicago'), // IANA, provider-local
  // Booking rules (consumed by the future public booking slot generator)
  slotLengthMinutes: integer("slot_length_minutes").notNull().default(30),
  bufferMinutes: integer("buffer_minutes").notNull().default(0),
  minimumNoticeHours: integer("minimum_notice_hours").notNull().default(24),
  bookingHorizonDays: integer("booking_horizon_days").notNull().default(30),
  // Optional explicit bookable window (provider-local YYYY-MM-DD). When set, only
  // dates within [start, end] are offered, intersected with the rolling horizon.
  // Null = unbounded on that side (fall back to today / rolling horizon).
  bookableStartDate: text("bookable_start_date"),
  bookableEndDate: text("bookable_end_date"),
  isBookable: boolean("is_bookable").notNull().default(true), // include in PUBLIC booking
  isEnabled: boolean("is_enabled").notNull().default(true),   // availability feature on for this user
  bookingTemplate: text("booking_template").$type<BookingTemplate>().notNull().default(DEFAULT_BOOKING_TEMPLATE),
  bookingLogoStyle: text("booking_logo_style").$type<BookingLogoStyle>().notNull().default("logo"),
  bookingLogoSize: text("booking_logo_size").$type<BookingLogoSize>().notNull().default("medium"),
  bookingLogoBackground: text("booking_logo_background").notNull().default("auto"),
  bookingSlug: text("booking_slug"),                          // public short-link (/book/:slug); null until first save
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  userUnique: uniqueIndex("user_availability_user_unique").on(table.userId),
  tenantIdx: index("user_availability_tenant_idx").on(table.tenantId),
  // Unique across users; Postgres allows multiple NULLs so unsaved rows don't collide.
  bookingSlugUnique: uniqueIndex("user_availability_booking_slug_unique").on(table.bookingSlug),
}));

// Date-specific overrides: a day off / holiday / vacation (type 'off') or
// special hours that replace the weekly schedule for that date (type 'custom').
export const userAvailabilityOverrides = pgTable("user_availability_overrides", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }),
  date: text("date").notNull(), // 'YYYY-MM-DD', provider-local calendar date
  type: text("type").notNull().default('off'), // 'off' | 'custom'
  ranges: text("ranges"), // JSON array of {start,end} when type='custom'; null for 'off'
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  userDateUnique: uniqueIndex("user_availability_override_user_date_unique").on(table.userId, table.date),
  userDateIdx: index("user_availability_override_user_date_idx").on(table.userId, table.date),
}));

export const userAvailabilityRelations = relations(userAvailability, ({ one }) => ({
  tenant: one(tenants, { fields: [userAvailability.tenantId], references: [tenants.id] }),
  user: one(betterAuthUser, { fields: [userAvailability.userId], references: [betterAuthUser.id] }),
}));

export const userAvailabilityOverrideRelations = relations(userAvailabilityOverrides, ({ one }) => ({
  tenant: one(tenants, { fields: [userAvailabilityOverrides.tenantId], references: [tenants.id] }),
  user: one(betterAuthUser, { fields: [userAvailabilityOverrides.userId], references: [betterAuthUser.id] }),
}));

// User availability schemas
const availabilityTimeStr = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:MM (24h)");
const availabilityRangeSchema = z.object({
  start: availabilityTimeStr,
  end: availabilityTimeStr,
}).refine((r) => r.start < r.end, { message: "End time must be after start time", path: ["end"] });

const availabilityDaySchema = z.object({
  day: z.number().int().min(0).max(6),
  enabled: z.boolean(),
  ranges: z.array(availabilityRangeSchema).max(6).superRefine((ranges, ctx) => {
    // Disallow overlapping ranges within a day (cross-midnight ranges are not supported in v1).
    const sorted = [...ranges].sort((a, b) => a.start.localeCompare(b.start));
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].start < sorted[i - 1].end) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Time ranges overlap" });
        break;
      }
    }
  }),
});

export const weeklyHoursSchema = z.array(availabilityDaySchema).length(7);

const availabilityDateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

export const upsertUserAvailabilitySchema = z.object({
  bookingTemplate: z.enum(BOOKING_TEMPLATES).optional(),
  bookingLogoStyle: z.enum(BOOKING_LOGO_STYLES).optional(),
  bookingLogoSize: z.enum(BOOKING_LOGO_SIZES).optional(),
  bookingLogoBackground: z.string().regex(BOOKING_LOGO_BACKGROUND).optional(),
  weeklyHours: weeklyHoursSchema.optional(),
  timezone: z.string().min(1).optional(),
  slotLengthMinutes: z.number().int().min(5).max(480).optional(),
  bufferMinutes: z.number().int().min(0).max(240).optional(),
  minimumNoticeHours: z.number().int().min(0).max(8760).optional(),
  bookingHorizonDays: z.number().int().min(1).max(365).optional(),
  // Empty string from a cleared <input type="date"> normalizes to null (unbounded).
  bookableStartDate: availabilityDateStr.nullable().optional().or(z.literal("").transform(() => null)),
  bookableEndDate: availabilityDateStr.nullable().optional().or(z.literal("").transform(() => null)),
  isBookable: z.boolean().optional(),
  isEnabled: z.boolean().optional(),
}).superRefine((d, ctx) => {
  if (d.bookableStartDate && d.bookableEndDate && d.bookableEndDate < d.bookableStartDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "End date must be on or after the start date",
      path: ["bookableEndDate"],
    });
  }
});

export const createAvailabilityOverrideSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  type: z.enum(['off', 'custom']).default('off'),
  ranges: z.array(availabilityRangeSchema).max(6).optional().nullable(),
  note: z.string().max(200).optional().nullable(),
}).superRefine((d, ctx) => {
  if (d.type === 'custom' && (!d.ranges || d.ranges.length === 0)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Custom hours require at least one range", path: ["ranges"] });
  }
});

export const updateAvailabilityOverrideSchema = createAvailabilityOverrideSchema;

export type UserAvailability = typeof userAvailability.$inferSelect;
export type InsertUserAvailability = typeof userAvailability.$inferInsert;
export type UserAvailabilityOverride = typeof userAvailabilityOverrides.$inferSelect;
export type InsertUserAvailabilityOverride = typeof userAvailabilityOverrides.$inferInsert;
export type WeeklyHours = z.infer<typeof weeklyHoursSchema>;
export type AvailabilityRange = z.infer<typeof availabilityRangeSchema>;
export type UpsertUserAvailabilityData = z.infer<typeof upsertUserAvailabilitySchema>;
export type CreateAvailabilityOverrideData = z.infer<typeof createAvailabilityOverrideSchema>;

// Update tenant relations to include appointments and templates
export const tenantRelationsUpdated = relations(tenants, ({ many }) => ({
  users: many(betterAuthUser),
  stores: many(stores),
  shops: many(shops),
  forms: many(forms),
  refreshTokens: many(refreshTokens),
  verificationTokens: many(verificationTokens),
  formResponses: many(formResponses),
  emailContacts: many(emailContacts),
  emailLists: many(emailLists),
  contactTags: many(contactTags),
  contactListMemberships: many(contactListMemberships),
  contactTagAssignments: many(contactTagAssignments),
  newsletters: many(newsletters),
  campaigns: many(campaigns),
  emailActivities: many(emailActivity),
  bouncedEmails: many(bouncedEmails),
  emailSends: many(emailSends),
  emailContent: many(emailContent),
  emailEvents: many(emailEvents),
  birthdaySettings: many(birthdaySettings),
  appointments: many(appointments),
  appointmentReminders: many(appointmentReminders),
  templates: many(templates),
  triggerTasks: many(triggerTasks),
}));

// Trigger.dev Tasks tracking table for recording all background tasks
// Tracks outgoing tasks and their status updates at a local level
export const triggerTasks = pgTable("trigger_tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: 'cascade' }),
  shopId: varchar("shop_id").references(() => shops.id, { onDelete: 'set null' }),

  // Task identification
  taskId: text("task_id").notNull(), // Trigger.dev task identifier e.g., 'send-appointment-reminder'
  runId: text("run_id"), // Trigger.dev run ID (starts with 'run_')
  idempotencyKey: text("idempotency_key").unique(), // Prevent duplicate triggers

  // Task payload
  payload: text("payload").notNull(), // JSON payload sent to Trigger.dev

  // Status tracking
  status: text("status").notNull().default('pending'), // pending, triggered, running, completed, failed, cancelled

  // Retry tracking
  attemptCount: integer("attempt_count").default(0),
  maxAttempts: integer("max_attempts").default(3),
  lastAttemptAt: timestamp("last_attempt_at"),

  // Scheduling
  scheduledFor: timestamp("scheduled_for"), // If task is scheduled for future execution

  // Result tracking
  output: text("output"), // JSON output from task execution
  errorMessage: text("error_message"),
  errorCode: text("error_code"), // Error code if failed

  // Related records (for easier querying)
  relatedType: text("related_type"), // 'appointment_reminder', 'newsletter', 'email', 'bulk_email'
  relatedId: varchar("related_id"), // ID of the related record

  // Timestamps
  triggeredAt: timestamp("triggered_at"), // When task was triggered to Trigger.dev
  startedAt: timestamp("started_at"), // When task started executing
  completedAt: timestamp("completed_at"), // When task finished (success or failure)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Trigger tasks relations
export const triggerTaskRelations = relations(triggerTasks, ({ one }) => ({
  tenant: one(tenants, {
    fields: [triggerTasks.tenantId],
    references: [tenants.id],
  }),
}));

// Trigger task status enum
export const triggerTaskStatuses = ['pending', 'triggered', 'running', 'completed', 'failed', 'cancelled'] as const;
export type TriggerTaskStatus = typeof triggerTaskStatuses[number];

// Trigger task related types
export const triggerTaskRelatedTypes = ['appointment_reminder', 'newsletter', 'email', 'bulk_email', 'scheduled_email'] as const;
export type TriggerTaskRelatedType = typeof triggerTaskRelatedTypes[number];

// Trigger task types
export type TriggerTask = typeof triggerTasks.$inferSelect;
export type InsertTriggerTask = typeof triggerTasks.$inferInsert;

// Legacy aliases for backwards compatibility during migration
export const inngestEvents = triggerTasks;
export const inngestEventStatuses = triggerTaskStatuses;
export type InngestEventStatus = TriggerTaskStatus;
export const inngestEventRelatedTypes = triggerTaskRelatedTypes;
export type InngestEventRelatedType = TriggerTaskRelatedType;
export type InngestEvent = TriggerTask;
export type InsertInngestEvent = InsertTriggerTask;

// Appointment schemas
export const createAppointmentSchema = z.object({
  customerId: z.string().uuid("Please select a valid customer"),
  providerId: z.string().min(1).optional().nullable(),
  title: z.string().min(1, "Appointment title is required"),
  description: z.string().optional(),
  appointmentDate: z.coerce.date().refine(
    (date) => {
      const now = new Date();
      now.setSeconds(0, 0); // Round down to the minute
      return date >= now;
    },
    { message: "Appointment date must be in the future" }
  ),
  duration: z.number().int().positive().default(60),
  location: z.string().optional(),
  serviceType: z.string().optional(),
  notes: z.string().optional(),
  recurrenceFrequency: z.enum(['none', 'daily', 'weekly', 'monthly']).optional().default('none'),
  recurrenceInterval: z.number().int().min(1).max(12).optional().default(1),
  recurrenceCount: z.number().int().min(1).max(365).optional().nullable(),
  recurrenceEndDate: z.coerce.date().optional().nullable(),
  reminderSettings: z.string().optional(), // JSON string
}).superRefine((data, ctx) => {
  if (data.recurrenceFrequency && data.recurrenceFrequency !== 'none') {
    if (!data.recurrenceCount && !data.recurrenceEndDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['recurrenceCount'],
        message: 'Recurring appointments need an occurrence count or end date',
      });
    }
    if (data.recurrenceEndDate && data.recurrenceEndDate < data.appointmentDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['recurrenceEndDate'],
        message: 'Recurrence end date must be after the appointment date',
      });
    }
  }
});

export const updateAppointmentSchema = z.object({
  providerId: z.string().min(1).optional().nullable(),
  title: z.string().min(1, "Appointment title is required").optional(),
  description: z.string().optional(),
  appointmentDate: z.coerce.date().refine(
    (date) => {
      const now = new Date();
      now.setSeconds(0, 0); // Round down to the minute
      return date.getTime() >= now.getTime() - 24 * 60 * 60 * 1000; // Allow dates within last 24 hours
    },
    { message: "Appointment date must not be in the distant past" }
  ).optional(),
  duration: z.number().int().positive().optional(),
  location: z.string().optional(),
  serviceType: z.string().optional(),
  status: z.enum(['scheduled', 'confirmed', 'cancelled', 'completed', 'no_show']).optional(),
  notes: z.string().optional(),
  recurrenceFrequency: z.enum(['none', 'daily', 'weekly', 'monthly']).optional(),
  recurrenceInterval: z.number().int().min(1).max(12).optional().nullable(),
  recurrenceCount: z.number().int().min(1).max(365).optional().nullable(),
  recurrenceEndDate: z.coerce.date().optional().nullable(),
  recurrenceSeriesId: z.string().optional().nullable(),
  recurrenceParentId: z.string().optional().nullable(),
  reminderSettings: z.string().optional(),
});

export const createAppointmentReminderSchema = z.object({
  appointmentId: z.string().uuid(),
  reminderType: z.enum(['email', 'sms', 'push']).default('email'),
  reminderTiming: z.enum(['now', '5m', '30m', '1h', '5h', '10h', 'custom']).default('1h'),
  customMinutesBefore: z.number().min(1).max(10080).optional(), // Up to 1 week before
  scheduledFor: z.coerce.date(),
  timezone: z.string().default('America/Chicago'), // IANA timezone identifier
  content: z.string().max(5000).optional(),
}).superRefine((data, ctx) => {
  // Only enforce future-date validation when not sending immediately
  if (data.reminderTiming !== 'now') {
    const now = new Date();
    now.setSeconds(0, 0); // Round down to the minute
    if (data.scheduledFor < now) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Reminder scheduled time must be in the future",
        path: ["scheduledFor"],
      });
    }
  }
});

// Appointment types
export type Appointment = typeof appointments.$inferSelect;
export type InsertAppointment = typeof appointments.$inferInsert;
export type CreateAppointmentData = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointmentData = z.infer<typeof updateAppointmentSchema>;

export type AppointmentReminder = typeof appointmentReminders.$inferSelect;
export type InsertAppointmentReminder = typeof appointmentReminders.$inferInsert;
export type CreateAppointmentReminderData = z.infer<typeof createAppointmentReminderSchema>;

// Appointment note schemas
export const createAppointmentNoteSchema = z.object({
  appointmentId: z.string().uuid("Valid appointment ID is required"),
  content: z.string().min(1, "Note content is required"),
});

export const updateAppointmentNoteSchema = z.object({
  content: z.string().min(1, "Note content is required"),
});

// Appointment note types
export type AppointmentNote = typeof appointmentNotes.$inferSelect;
export type InsertAppointmentNote = typeof appointmentNotes.$inferInsert;
export type CreateAppointmentNoteData = z.infer<typeof createAppointmentNoteSchema>;
export type UpdateAppointmentNoteData = z.infer<typeof updateAppointmentNoteSchema>;

// Extended appointment types with relationships
export interface AppointmentWithDetails extends Appointment {
  customer: EmailContact;
  user: User;
  reminders?: AppointmentReminder[];
  appointmentNotes?: AppointmentNote[];
}

export interface AppointmentFilters {
  search?: string;
  status?: 'scheduled' | 'confirmed' | 'cancelled' | 'completed' | 'no_show' | 'all';
  customerId?: string;
  dateFrom?: Date;
  dateTo?: Date;
  serviceType?: string;
}

// Email templates table for reusable email content
export const templates = pgTable("templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => betterAuthUser.id, { onDelete: 'cascade' }), // Who created the template
  name: text("name").notNull(),
  channel: text("channel").notNull(), // individual, promotional, newsletter, transactional
  category: text("category").notNull(), // welcome, retention, seasonal, update, custom
  subjectLine: text("subject_line").notNull(),
  preview: text("preview"), // Preview text for email clients
  body: text("body").notNull(), // HTML or plain text content
  usageCount: integer("usage_count").default(0),
  lastUsed: timestamp("last_used"),
  isFavorite: boolean("is_favorite").default(false),
  tags: text("tags").array().default(sql`'{}'`), // Array of tags for organization
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Template relations
export const templateRelations = relations(templates, ({ one }) => ({
  tenant: one(tenants, {
    fields: [templates.tenantId],
    references: [tenants.id],
  }),
  user: one(betterAuthUser, {
    fields: [templates.userId],
    references: [betterAuthUser.id],
  }),
}));

// Template channel and category enums
export const templateChannels = ['individual', 'promotional', 'newsletter', 'transactional', 'single-purpose'] as const;
export type TemplateChannel = typeof templateChannels[number];

export const templateCategories = ['welcome', 'retention', 'seasonal', 'update', 'custom'] as const;
export type TemplateCategory = typeof templateCategories[number];

// Template schemas
export const createTemplateSchema = z.object({
  name: z.string().min(1, "Template name is required"),
  channel: z.enum(templateChannels),
  category: z.enum(templateCategories),
  subjectLine: z.string().min(1, "Subject line is required"),
  preview: z.string().optional(),
  body: z.string().min(1, "Template content is required"),
  tags: z.array(z.string()).default([]),
  isFavorite: z.boolean().default(false),
});

export const updateTemplateSchema = z.object({
  name: z.string().min(1, "Template name is required").optional(),
  channel: z.enum(templateChannels).optional(),
  category: z.enum(templateCategories).optional(),
  subjectLine: z.string().min(1, "Subject line is required").optional(),
  preview: z.string().optional(),
  body: z.string().min(1, "Template content is required").optional(),
  tags: z.array(z.string()).optional(),
  isFavorite: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const insertTemplateSchema = createInsertSchema(templates).omit({
  id: true,
  tenantId: true,
  userId: true,
  usageCount: true,
  lastUsed: true,
  createdAt: true,
  updatedAt: true,
});

// Template types
export type Template = typeof templates.$inferSelect;
export type InsertTemplate = z.infer<typeof insertTemplateSchema>;
export type CreateTemplateData = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateData = z.infer<typeof updateTemplateSchema>;

// Extended template types with relationships
export interface TemplateWithDetails extends Template {
  user: User;
}

export interface TemplateFilters {
  search?: string;
  channel?: TemplateChannel | 'all';
  category?: TemplateCategory | 'all';
  favoritesOnly?: boolean;
  isActive?: boolean;
}

// Activity logs table for tracking all user actions
// GDPR/Compliance Note: ip_address and user_agent are personal data (Recital 30).
// These fields MUST be anonymized or deleted after the retention period (default: 12 months).
// Use the scheduled anonymization job to enforce this policy.
export const activityLogs = pgTable("activity_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").references(() => betterAuthUser.id, { onDelete: 'set null' }),

  // What entity was affected
  entityType: text("entity_type").notNull(), // 'shop', 'user', 'appointment', 'email', 'contact', etc.
  entityId: varchar("entity_id"), // ID of the affected entity
  entityName: text("entity_name"), // Human-readable name (e.g., shop name)

  // What happened
  activityType: text("activity_type").notNull(), // 'created', 'updated', 'deleted', 'sent', 'scheduled', etc.
  description: text("description"), // Human-readable description

  // Change details
  changes: text("changes"), // JSON: { field: { old: value, new: value } }
  metadata: text("metadata"), // JSON: Additional context data

  // Request context (GDPR: anonymize after 12 months)
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),

  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  tenantIdIdx: index("activity_logs_tenant_id_idx").on(table.tenantId),
  userIdIdx: index("activity_logs_user_id_idx").on(table.userId),
  createdAtIdx: index("activity_logs_created_at_idx").on(table.createdAt),
  entityTypeIdx: index("activity_logs_entity_type_idx").on(table.entityType),
  tenantCreatedAtIdx: index("activity_logs_tenant_created_at_idx").on(table.tenantId, table.createdAt),
}));

// Activity log relations
export const activityLogRelations = relations(activityLogs, ({ one }) => ({
  tenant: one(tenants, {
    fields: [activityLogs.tenantId],
    references: [tenants.id],
  }),
  user: one(betterAuthUser, {
    fields: [activityLogs.userId],
    references: [betterAuthUser.id],
  }),
}));

// Activity log types
export type ActivityLog = typeof activityLogs.$inferSelect;
export type InsertActivityLog = typeof activityLogs.$inferInsert;

// Extended type with user details
export interface ActivityLogWithUser extends ActivityLog {
  user: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string;
    avatarUrl: string | null;
  };
}

// Activity log query schema
export const activityLogQuerySchema = z.object({
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  activityType: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).default(20),
  offset: z.coerce.number().min(0).default(0),
});

export type ActivityLogQuery = z.infer<typeof activityLogQuerySchema>;

// Role Permissions - stores custom permission overrides per tenant
export const rolePermissions = pgTable("role_permissions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: varchar("tenant_id").notNull(),
  role: text("role").notNull(), // Owner, Administrator, Manager, Employee
  permissions: text("permissions").notNull(), // JSON string of permission overrides
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: text("updated_by"), // user ID who last updated
}, (table) => ({
  tenantRoleIdx: uniqueIndex("role_permissions_tenant_role_idx").on(table.tenantId, table.role),
  tenantIdIdx: index("role_permissions_tenant_id_idx").on(table.tenantId),
}));

export const rolePermissionRelations = relations(rolePermissions, ({ one }) => ({
  tenant: one(tenants, {
    fields: [rolePermissions.tenantId],
    references: [tenants.id],
  }),
  updatedByUser: one(betterAuthUser, {
    fields: [rolePermissions.updatedBy],
    references: [betterAuthUser.id],
  }),
}));

export type RolePermission = typeof rolePermissions.$inferSelect;
export type InsertRolePermission = typeof rolePermissions.$inferInsert;

// Custom field definitions for email contacts (tenant-level)
export const contactCustomFields = pgTable("contact_custom_fields", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: text("name").notNull(),
  label: text("label").notNull(), // Display label
  fieldType: text("field_type").notNull().default('text'), // text, number, date, select, url, boolean
  mask: text("mask"), // Format subtype — text: single_line|multi_line; number: plain|phone_with_area|phone_no_area|currency|percentage; date: date_only|date_time|time_only
  options: text("options"), // JSON array of options for 'select' type, e.g. '["Option A","Option B"]'
  placeholder: text("placeholder"),
  isRequired: boolean("is_required").default(false),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Custom field values per contact
export const contactCustomFieldValues = pgTable("contact_custom_field_values", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  contactId: varchar("contact_id").notNull().references(() => emailContacts.id, { onDelete: 'cascade' }),
  fieldId: varchar("field_id").notNull().references(() => contactCustomFields.id, { onDelete: 'cascade' }),
  value: text("value"), // All values stored as text, parsed by fieldType on read
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Custom field relations
export const contactCustomFieldRelations = relations(contactCustomFields, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [contactCustomFields.tenantId],
    references: [tenants.id],
  }),
  values: many(contactCustomFieldValues),
}));

export const contactCustomFieldValueRelations = relations(contactCustomFieldValues, ({ one }) => ({
  tenant: one(tenants, {
    fields: [contactCustomFieldValues.tenantId],
    references: [tenants.id],
  }),
  contact: one(emailContacts, {
    fields: [contactCustomFieldValues.contactId],
    references: [emailContacts.id],
  }),
  field: one(contactCustomFields, {
    fields: [contactCustomFieldValues.fieldId],
    references: [contactCustomFields.id],
  }),
}));

// Custom field schemas
export const createContactCustomFieldSchema = z.object({
  name: z.string().min(1, "Field name is required").max(100),
  label: z.string().min(1, "Display label is required").max(100),
  fieldType: z.enum(['text', 'number', 'date', 'select', 'url', 'boolean']).default('text'),
  mask: z.string().max(50).optional().nullable(), // Format subtype per fieldType
  options: z.array(z.string()).optional(), // For select type
  placeholder: z.string().max(200).optional(),
  isRequired: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});

export const updateContactCustomFieldSchema = createContactCustomFieldSchema.partial();

// Custom field types
export type ContactCustomField = typeof contactCustomFields.$inferSelect;
export type InsertContactCustomField = typeof contactCustomFields.$inferInsert;
export type ContactCustomFieldValue = typeof contactCustomFieldValues.$inferSelect;
export type InsertContactCustomFieldValue = typeof contactCustomFieldValues.$inferInsert;

// Blog design settings for tenant-wide public newsletter/blog page branding
export const blogDesign = pgTable("blog_design", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  templateId: text("template_id").$type<BlogTemplate>().notNull().default(DEFAULT_BLOG_TEMPLATE),
  tenantId: varchar("tenant_id").notNull().unique().references(() => tenants.id, { onDelete: 'cascade' }),
  companyName: text("company_name").default(''),
  headerMode: text("header_mode").default('logo'), // 'logo' | 'banner'
  logoUrl: text("logo_url"),
  darkLogoUrl: text("dark_logo_url"),
  logoSize: text("logo_size").default('medium'), // small | medium | large | xlarge
  logoAlignment: text("logo_alignment").default('center'), // left | center | right
  bannerUrl: text("banner_url"),
  showCompanyName: text("show_company_name").default('true'), // 'true' | 'false'
  primaryColor: text("primary_color").default('#3B82F6'),
  secondaryColor: text("secondary_color").default('#1E40AF'),
  accentColor: text("accent_color").default('#10B981'),
  pageBackgroundColor: text("page_background_color").default('#F3F4F6'),
  fontFamily: text("font_family").default('Arial, sans-serif'),
  headerText: text("header_text"),
  footerText: text("footer_text"),
  socialLinks: text("social_links"), // JSON: { facebook, twitter, instagram, linkedin }
  newsletterEditorType: text("newsletter_editor_type").default('v1'), // Unused: the default editor setting was removed. Kept so db:push does not drop the column
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Blog design relations
export const blogDesignRelations = relations(blogDesign, ({ one }) => ({
  tenant: one(tenants, {
    fields: [blogDesign.tenantId],
    references: [tenants.id],
  }),
}));

// Blog design types
export type BlogDesign = typeof blogDesign.$inferSelect;
export type InsertBlogDesign = typeof blogDesign.$inferInsert;

export const emailSenders = pgTable("email_senders", {
  tenantId: varchar("tenant_id").primaryKey().references(() => tenants.id, { onDelete: "cascade" }),
  mode: text("mode", { enum: ["default", "alias", "domain"] }).notNull().default("default"),
  alias: text("alias").unique(),
  claimedDomain: text("claimed_domain").unique(),
  sesTenant: text("ses_tenant").unique(),
  setup: jsonb("setup").$type<import("./mail/types").DomainSetup>(),
  revision: uuid("revision").notNull().defaultRandom(),
});

// Customer loyalty identities are scoped to one program, separate from team accounts.
export const loyaltyPrograms = pgTable("loyalty_programs", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: varchar("tenant_id").notNull().unique().references(() => tenants.id, { onDelete: "cascade" }),
  reward: text("reward").notNull(),
  goal: integer("goal").notNull(),
  theme: text("theme").$type<import("./loyalty").Settings["theme"]>().notNull(),
  active: boolean("active").notNull(),
  version: integer("version").notNull().default(1),
});

export const loyaltyMembers = pgTable("loyalty_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  programId: uuid("program_id").notNull().references(() => loyaltyPrograms.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  termsVersion: text("terms_version"),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  language: text("language"),
  marketingConfirmedAt: timestamp("marketing_confirmed_at", { withTimezone: true }),
  passwordHash: text("password_hash"),
  sessionHash: text("session_hash"),
  sessionExpires: timestamp("session_expires", { withTimezone: true }),
  birthday: text("birthday"),
  checkoutCode: text("checkout_code"),
  checkoutExpires: timestamp("checkout_expires", { withTimezone: true }),
  offlineCode: text("offline_code"),
  offlineExpires: timestamp("offline_expires", { withTimezone: true }),
  stamps: integer("stamps").notNull().default(0),
  rewards: integer("rewards").notNull().default(0),
  redeemed: integer("redeemed").notNull().default(0),
}, t => [
  uniqueIndex("loyalty_email_idx").on(t.programId, t.email),
  uniqueIndex("loyalty_checkout_idx").on(t.programId, t.checkoutCode),
  uniqueIndex("loyalty_offline_idx").on(t.programId, t.offlineCode),
  uniqueIndex("loyalty_session_idx").on(t.sessionHash),
]);

export const loyaltyChallenges = pgTable("loyalty_challenges", {
  programId: uuid("program_id").notNull().references(() => loyaltyPrograms.id, { onDelete: "cascade" }),
  emailHash: text("email_hash").notNull(),
  termsVersion: text("terms_version"),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  visitHash: text("visit_hash"),
  language: text("language"),
  marketing: boolean("marketing").notNull().default(false),
  codeHash: text("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  expires: timestamp("expires", { withTimezone: true }).notNull(),
}, t => [
  primaryKey({ columns: [t.programId, t.emailHash] }),
  index("loyalty_expiry_idx").on(t.expires),
]);

export const loyaltyEvents = pgTable("loyalty_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  memberId: uuid("member_id").notNull().references(() => loyaltyMembers.id, { onDelete: "cascade" }),
  staffId: text("staff_id").references(() => betterAuthUser.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  goal: integer("goal").notNull(),
  reward: text("reward").notNull(),
  stampsAfter: integer("stamps_after"),
  rewardsAfter: integer("rewards_after"),
  receiptDue: timestamp("receipt_due", { withTimezone: true }),
  receiptAttempts: integer("receipt_attempts").notNull().default(0),
  receiptStatus: text("receipt_status"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [
  index("loyalty_member_events_idx").on(t.memberId),
  index("loyalty_receipts_idx").on(t.receiptDue).where(sql`${t.receiptDue} IS NOT NULL`),
]);

export const loyaltyStampRequests = pgTable("loyalty_stamp_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  memberId: uuid("member_id").notNull().references(() => loyaltyMembers.id, { onDelete: "cascade" }),
  termsVersion: text("terms_version"),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  visitHash: text("visit_hash"),
  status: text("status").$type<import("./loyalty").RequestStatus>().notNull().default("pending"),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  staffId: text("staff_id").references(() => betterAuthUser.id, { onDelete: "set null" }),
}, t => [
  uniqueIndex("loyalty_visit_hash_idx").on(t.visitHash),
  uniqueIndex("loyalty_one_pending_request").on(t.memberId).where(sql`${t.status} = 'pending'`),
  index("loyalty_member_requests_idx").on(t.memberId, t.requestedAt),
  index("loyalty_recent_reviews_idx").on(t.resolvedAt),
]);

export const loyaltyPushSubscriptions = pgTable("loyalty_push_subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => betterAuthUser.id, { onDelete: "cascade" }),
  sessionId: text("session_id").notNull().references(() => betterAuthSession.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
}, t => [
  index("loyalty_push_tenant_idx").on(t.tenantId),
  index("loyalty_push_session_idx").on(t.sessionId),
]);
