// What the Light plan leaves out, shared by the server (which enforces it) and the
// client (which hides it). Light covers contacts, birthdays and yearly contact.

export type PlanFeatureSet = 'full' | 'light';

/** Shown before someone moves to Light from a plan that has these. */
export const LIGHT_PLAN_LOSSES = [
  'Newsletters', 'AI tools', 'One-time emails', 'Promotions', 'Holiday e-cards',
  'Forms', 'Appointments', 'Templates', 'Segmentation', 'Analytics',
] as const;

type Feature = (typeof LIGHT_PLAN_LOSSES)[number];

const API_RULES: Array<[Feature, RegExp, method?: RegExp]> = [
  ['Newsletters', /^\/api\/(newsletters|newsletter-images|newsletter-stats|newsletter-reactions|blog-design)(\/|$)/],
  ['AI tools', /^\/api\/ai(\/|$)/],
  ['One-time emails', /^\/api\/(email-compose|email\/send)(\/|$)/],
  // Emails scheduled before moving to Light can still be seen and cancelled.
  ['One-time emails', /^\/api\/email-contacts\/[^/]+\/(send-email|schedule|scheduled\/[^/]+)$/, /^(POST|PUT)$/],
  ['Promotions', /^\/api\/(promotions|promotion-stats|loyalty)(\/|$)/],
  ['Holiday e-cards', /^\/api\/(custom-cards|e-card-settings)(\/|$)/],
  ['Forms', /^\/api\/(forms|form-tags)(\/|$)/],
  ['Appointments', /^\/api\/(appointments|appointment-reminders|appointment-notes|availability)(\/|$)/],
  ['Templates', /^\/api\/(templates|email-templates)(\/|$)/],
  ['Segmentation', /^\/api\/segment-lists(\/|$)/],
  ['Analytics', /^\/api\/analytics(\/|$)/],
];

const PAGE_RULES: Array<[Feature, RegExp]> = [
  ['Newsletters', /^\/(newsletters?|email-approvals|live-activity)(\/|$)/],
  ['One-time emails', /^\/email-compose(\/|$)/],
  ['Promotions', /^\/(promotions|promotion-campaigns|loyalty)(\/|$)/],
  ['Holiday e-cards', /^\/e-cards(\/|$)/],
  ['Forms', /^\/forms(\/|$)/],
  ['Appointments', /^\/appointments(\/|$)/],
  ['Templates', /^\/templates(\/|$)/],
  ['Segmentation', /^\/segmentation(\/|$)/],
  ['Analytics', /^\/(analytics|email-analytics)(\/|$)/],
];

// Express ignores case and a trailing slash when it matches routes, so do the same.
const normalize = (url: string) => url.split(/[?#]/)[0].toLowerCase().replace(/(.)\/+$/, '$1');

/** The feature an API request needs that Light does not include, if any. */
export function lightPlanApiBlock(method: string, url: string): Feature | null {
  const path = normalize(url);
  const rule = API_RULES.find(([, pattern, methods]) =>
    pattern.test(path) && (!methods || methods.test(method.toUpperCase())));
  return rule ? rule[0] : null;
}

/** The feature an app page belongs to that Light does not include, if any. */
export function lightPlanPageBlock(url: string): Feature | null {
  const path = normalize(url);
  const rule = PAGE_RULES.find(([, pattern]) => pattern.test(path));
  return rule ? rule[0] : null;
}

/** Shops to show for a plan: a limit of 0 still includes the account's main shop. */
export const includedShops = (maxShops: number | null) => maxShops === null ? null : Math.max(maxShops, 1);

// Compare tiers on the same monthly basis even when the billing interval changes.
// A legacy Free customer starting a paid plan still needs Checkout.
type Tier = { price: string; featureSet: PlanFeatureSet };
export function isDowngrade(current: Tier, target: Tier) {
  return Number(current.price) > 0 && (Number(target.price) < Number(current.price) ||
    (current.featureSet === 'full' && target.featureSet === 'light'));
}
