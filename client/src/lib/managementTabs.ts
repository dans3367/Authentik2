// The categories of the management menu, in the order they are shown.
export const managementCategories = ["account", "people", "email", "contacts", "bookings"] as const;
export type ManagementCategory = (typeof managementCategories)[number];

// Every tab, in menu order: tabs of one category sit together.
export const managementTabs = {
  "account-usage": { category: "account", label: "accountUsage" },
  "activity-logs": { category: "account", label: "activityLogs" },
  users: { category: "people", label: "users" },
  shops: { category: "people", label: "shops" },
  tags: { category: "people", label: "tags" },
  design: { category: "email", label: "design" },
  sender: { category: "email", label: "sender" },
  "review-and-send": { category: "email", label: "reviewAndSend" },
  "custom-fields": { category: "contacts", label: "customFields" },
  "bulk-import": { category: "contacts", label: "bulkImport" },
  bookings: { category: "bookings", label: "bookingLink" },
  "booking-template": { category: "bookings", label: "bookingTemplate" },
} as const satisfies Record<string, { category: ManagementCategory; label: string }>;

export type ManagementTab = keyof typeof managementTabs;

// Email and blog design used to be two tabs; old links still land on the
// combined tab, opened at the matching section.
const legacyDesignTabs: Record<string, DesignSection> = {
  "email-design": "email",
  "blog-design": "blog",
};

export function managementTab(params: URLSearchParams): ManagementTab {
  const tab = params.get("tab");
  if (tab && Object.hasOwn(legacyDesignTabs, tab)) return "design";
  return tab && Object.hasOwn(managementTabs, tab) ? (tab as ManagementTab) : "account-usage";
}

export const designSections = ["email", "blog"] as const;
export type DesignSection = (typeof designSections)[number];

export function designSection(params: URLSearchParams): DesignSection {
  const section = params.get("design");
  if (section === "email" || section === "blog") return section;
  return legacyDesignTabs[params.get("tab") ?? ""] ?? "email";
}
