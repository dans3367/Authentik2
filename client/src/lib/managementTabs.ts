export const managementTabs = {
  "account-usage": "accountUsage",
  users: "users",
  shops: "shops",
  tags: "tags",
  design: "design",
  sender: "sender",
  "review-and-send": "reviewAndSend",
  "custom-fields": "customFields",
  "bulk-import": "bulkImport",
  "activity-logs": "activityLogs",
} as const;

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
