import type { UserRole } from './schema';

export const ROLE_HIERARCHY = {
  Employee: 1,
  Manager: 2,
  Administrator: 3,
  Owner: 4,
} as const satisfies Record<UserRole, number>;

export function isRole(role: unknown): role is UserRole {
  return typeof role === 'string' && Object.hasOwn(ROLE_HIERARCHY, role);
}

export function getAssignableRoles(role: string): UserRole[] {
  if (!isRole(role)) return [];
  return (Object.keys(ROLE_HIERARCHY) as UserRole[]).filter(
    target => ROLE_HIERARCHY[target] < ROLE_HIERARCHY[role],
  );
}

export const ownerOnlyPermissions = new Set(['billing.manage_subscription', 'billing.delete_account']);

export const DEFAULT_ROLE_PERMISSIONS = {
  Owner: {
    'users.view': true, 'users.create': true, 'users.edit': true, 'users.delete': true, 'users.manage_roles': true, 'users.toggle_status': true,
    'shops.view': true, 'shops.create': true, 'shops.edit': true, 'shops.delete': true, 'shops.toggle_status': true,
    'billing.view': true, 'billing.manage_subscription': true, 'billing.delete_account': true,
    'emails.view': true, 'emails.send': true, 'emails.view_status': true, 'emails.manage_design': true, 'emails.manage_suppression': true,
    'newsletters.view': true, 'newsletters.create': true, 'newsletters.send': true,
    'contacts.view': true, 'contacts.create': true, 'contacts.edit': true, 'contacts.delete': true, 'contacts.import': true, 'contacts.export': true,
    'tags.view': true, 'tags.create': true, 'tags.edit': true, 'tags.delete': true,
    'forms.view': true, 'forms.create': true, 'forms.edit': true, 'forms.delete': true,
    'promotions.view': true, 'promotions.create': true, 'promotions.manage': true,
    'loyalty.manage': true, 'loyalty.checkout': true,
    'cards.view': true, 'cards.create': true, 'cards.edit': true, 'cards.manage_images': true,
    'appointments.view': true, 'appointments.create': true, 'appointments.edit': true, 'appointments.delete': true, 'appointments.manage_reminders': true, 'appointments.manage_notes': true, 'appointments.send_reschedule': true, 'appointments.manage_availability': true,
    'segments.view': true, 'segments.create': true, 'segments.edit': true, 'segments.delete': true,
    'templates.view': true, 'templates.create': true, 'templates.edit': true, 'templates.delete': true, 'templates.duplicate': true,
    'birthdays.view': true, 'birthdays.manage': true,
    'activity.view': true,
    'analytics.view_dashboard': true, 'analytics.view_reports': true, 'analytics.export': true,
    'account_usage.view': true,
    'admin.view_sessions': true, 'admin.manage_sessions': true, 'admin.view_system_stats': true,
    'settings.view': true, 'settings.edit': true, 'settings.manage_2fa': true,
  },
  Administrator: {
    'users.view': true, 'users.create': true, 'users.edit': true, 'users.delete': true, 'users.manage_roles': true, 'users.toggle_status': true,
    'shops.view': true, 'shops.create': true, 'shops.edit': true, 'shops.delete': true, 'shops.toggle_status': true,
    'billing.view': true, 'billing.manage_subscription': false, 'billing.delete_account': false,
    'emails.view': true, 'emails.send': true, 'emails.view_status': true, 'emails.manage_design': true, 'emails.manage_suppression': true,
    'newsletters.view': true, 'newsletters.create': true, 'newsletters.send': true,
    'contacts.view': true, 'contacts.create': true, 'contacts.edit': true, 'contacts.delete': true, 'contacts.import': true, 'contacts.export': true,
    'tags.view': true, 'tags.create': true, 'tags.edit': true, 'tags.delete': true,
    'forms.view': true, 'forms.create': true, 'forms.edit': true, 'forms.delete': true,
    'promotions.view': true, 'promotions.create': true, 'promotions.manage': true,
    'loyalty.manage': true, 'loyalty.checkout': true,
    'cards.view': true, 'cards.create': true, 'cards.edit': true, 'cards.manage_images': true,
    'appointments.view': true, 'appointments.create': true, 'appointments.edit': true, 'appointments.delete': true, 'appointments.manage_reminders': true, 'appointments.manage_notes': true, 'appointments.send_reschedule': true, 'appointments.manage_availability': true,
    'segments.view': true, 'segments.create': true, 'segments.edit': true, 'segments.delete': true,
    'templates.view': true, 'templates.create': true, 'templates.edit': true, 'templates.delete': true, 'templates.duplicate': true,
    'birthdays.view': true, 'birthdays.manage': true,
    'activity.view': true,
    'analytics.view_dashboard': true, 'analytics.view_reports': true, 'analytics.export': true,
    'account_usage.view': true,
    'admin.view_sessions': true, 'admin.manage_sessions': true, 'admin.view_system_stats': true,
    'settings.view': true, 'settings.edit': false, 'settings.manage_2fa': true,
  },
  Manager: {
    'users.view': true, 'users.create': false, 'users.edit': false, 'users.delete': false, 'users.manage_roles': false, 'users.toggle_status': false,
    'shops.view': true, 'shops.create': true, 'shops.edit': true, 'shops.delete': false, 'shops.toggle_status': true,
    'billing.view': false, 'billing.manage_subscription': false, 'billing.delete_account': false,
    'emails.view': true, 'emails.send': true, 'emails.view_status': false, 'emails.manage_design': false, 'emails.manage_suppression': false,
    'newsletters.view': true, 'newsletters.create': true, 'newsletters.send': true,
    'contacts.view': true, 'contacts.create': true, 'contacts.edit': true, 'contacts.delete': false, 'contacts.import': true, 'contacts.export': true,
    'tags.view': true, 'tags.create': true, 'tags.edit': true, 'tags.delete': false,
    'forms.view': true, 'forms.create': true, 'forms.edit': true, 'forms.delete': false,
    'promotions.view': true, 'promotions.create': true, 'promotions.manage': false,
    'loyalty.manage': false, 'loyalty.checkout': true,
    'cards.view': true, 'cards.create': true, 'cards.edit': true, 'cards.manage_images': true,
    'appointments.view': true, 'appointments.create': true, 'appointments.edit': true, 'appointments.delete': true, 'appointments.manage_reminders': true, 'appointments.manage_notes': true, 'appointments.send_reschedule': true, 'appointments.manage_availability': false,
    'segments.view': true, 'segments.create': true, 'segments.edit': true, 'segments.delete': false,
    'templates.view': true, 'templates.create': true, 'templates.edit': true, 'templates.delete': false, 'templates.duplicate': true,
    'birthdays.view': true, 'birthdays.manage': true,
    'activity.view': true,
    'analytics.view_dashboard': true, 'analytics.view_reports': true, 'analytics.export': false,
    'account_usage.view': true,
    'admin.view_sessions': false, 'admin.manage_sessions': false, 'admin.view_system_stats': false,
    'settings.view': true, 'settings.edit': false, 'settings.manage_2fa': true,
  },
  Employee: {
    'users.view': false, 'users.create': false, 'users.edit': false, 'users.delete': false, 'users.manage_roles': false, 'users.toggle_status': false,
    'shops.view': true, 'shops.create': false, 'shops.edit': false, 'shops.delete': false, 'shops.toggle_status': false,
    'billing.view': false, 'billing.manage_subscription': false, 'billing.delete_account': false,
    'emails.view': true, 'emails.send': false, 'emails.view_status': false, 'emails.manage_design': false, 'emails.manage_suppression': false,
    'newsletters.view': true, 'newsletters.create': true, 'newsletters.send': true,
    'contacts.view': true, 'contacts.create': true, 'contacts.edit': false, 'contacts.delete': false, 'contacts.import': false, 'contacts.export': false,
    'tags.view': true, 'tags.create': false, 'tags.edit': false, 'tags.delete': false,
    'forms.view': true, 'forms.create': false, 'forms.edit': false, 'forms.delete': false,
    'promotions.view': true, 'promotions.create': false, 'promotions.manage': false,
    'loyalty.manage': false, 'loyalty.checkout': true,
    'cards.view': true, 'cards.create': false, 'cards.edit': false, 'cards.manage_images': false,
    'appointments.view': true, 'appointments.create': true, 'appointments.edit': false, 'appointments.delete': false, 'appointments.manage_reminders': false, 'appointments.manage_notes': true, 'appointments.send_reschedule': false, 'appointments.manage_availability': false,
    'segments.view': true, 'segments.create': false, 'segments.edit': false, 'segments.delete': false,
    'templates.view': true, 'templates.create': false, 'templates.edit': false, 'templates.delete': false, 'templates.duplicate': false,
    'birthdays.view': true, 'birthdays.manage': false,
    'activity.view': false,
    'analytics.view_dashboard': false, 'analytics.view_reports': false, 'analytics.export': false,
    'account_usage.view': false,
    'admin.view_sessions': false, 'admin.manage_sessions': false, 'admin.view_system_stats': false,
    'settings.view': false, 'settings.edit': false, 'settings.manage_2fa': true,
  },
} satisfies Record<UserRole, Record<string, boolean>>;

export type Permission = keyof typeof DEFAULT_ROLE_PERMISSIONS.Owner;
export type Permissions = Record<Permission, boolean>;

export function validOverrides(value: unknown): value is Partial<Permissions> {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.entries(value).every(([key, granted]) =>
      Object.hasOwn(DEFAULT_ROLE_PERMISSIONS.Owner, key) && typeof granted === 'boolean' &&
      !(granted && ownerOnlyPermissions.has(key)));
}

export function resolvePermissions(role: string, stored?: string): Permissions {
  if (!isRole(role)) throw new Error('Invalid role');
  const defaults = DEFAULT_ROLE_PERMISSIONS[role];
  if (role === 'Owner' || stored === undefined) return { ...defaults };
  const overrides: unknown = JSON.parse(stored);
  if (!validOverrides(overrides)) throw new Error('Invalid role permissions');
  return { ...defaults, ...overrides };
}
