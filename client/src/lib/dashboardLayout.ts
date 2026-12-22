/** Which cards the dashboard shows, in what order, and how wide they are. */
export const CARD_IDS = ["mainSlot", "comingUp", "scheduledEmails", "birthdays"] as const;
export type CardId = (typeof CARD_IDS)[number];

export const MIN_COL_SPAN = 3;
export const MAX_COL_SPAN = 12;

/** What the account's plan includes. */
export interface DashboardFeatures {
  newsletters: boolean;
  appointments: boolean;
}

/** Sizes and visibility only hold what the user changed. The defaults depend on the plan. */
export interface DashboardCards {
  order: CardId[];
  sizes: Partial<Record<CardId, number>>;
  visibility: Partial<Record<CardId, boolean>>;
}

export const defaultCards = (): DashboardCards => ({ order: [...CARD_IDS], sizes: {}, visibility: {} });

/** Scheduled emails are part of "Coming up" when the account has appointments. */
export function availableCards({ newsletters, appointments }: DashboardFeatures): CardId[] {
  return [
    ...(newsletters ? ["mainSlot" as const] : []),
    appointments ? "comingUp" : "scheduledEmails",
    "birthdays",
  ];
}

export function cardSpan(id: CardId, sizes: DashboardCards["sizes"], { newsletters, appointments }: DashboardFeatures) {
  const defaults: Record<CardId, number> = {
    mainSlot: 8,
    comingUp: newsletters ? 4 : 8,
    scheduledEmails: newsletters ? 4 : 6,
    birthdays: newsletters === appointments ? (newsletters ? 12 : 6) : 4,
  };
  return sizes[id] ?? defaults[id];
}

export function visibleCards(cards: DashboardCards, features: DashboardFeatures): CardId[] {
  const available = cards.order.filter((id) => availableCards(features).includes(id));
  const visible = available.filter((id) => cards.visibility[id] ?? true);
  // A plan change can leave only cards that were hidden.
  return visible.length ? visible : available;
}

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

/** Reads a layout saved on the server or in this browser. */
export function parseCards(saved: { cardOrder?: unknown; cardSizes?: unknown; cardVisibility?: unknown }): DashboardCards {
  const order: unknown[] = Array.isArray(saved.cardOrder) ? saved.cardOrder : [];
  const sizes = record(saved.cardSizes);
  const visibility = record(saved.cardVisibility);
  const cards = defaultCards();

  for (const id of CARD_IDS) {
    if (typeof visibility[id] === "boolean") cards.visibility[id] = visibility[id];
  }

  // Appointments used to be a card of its own in a different grid. Those positions
  // and widths don't carry over, but cards the user hid stay hidden.
  if (order.includes("appointments") || "appointments" in sizes || "appointments" in visibility) {
    cards.visibility.comingUp = visibility.appointments !== false || visibility.scheduledEmails !== false;
    return cards;
  }

  const known = CARD_IDS.filter((id) => order.includes(id)).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  cards.order = [...known, ...CARD_IDS.filter((id) => !known.includes(id))];
  for (const id of CARD_IDS) {
    const size = sizes[id];
    if (typeof size === "number" && Number.isFinite(size)) {
      cards.sizes[id] = Math.max(MIN_COL_SPAN, Math.min(MAX_COL_SPAN, Math.round(size)));
    }
  }
  return cards;
}

export interface CardColumn {
  span: number;
  ids: CardId[];
}

/** Fills rows of 12 columns. A narrow card that doesn't fit goes under a card of the same width. */
export function arrangeCards(ids: CardId[], span: (id: CardId) => number): CardColumn[][] {
  const rows: CardColumn[][] = [];
  for (const id of ids) {
    const width = span(id);
    const row = rows.at(-1);
    const last = row?.at(-1);
    if (row && row.reduce((sum, column) => sum + column.span, width) <= MAX_COL_SPAN) {
      row.push({ span: width, ids: [id] });
    } else if (row && last && row.length > 1 && width <= 4 && last.span === width) {
      last.ids.push(id);
    } else {
      rows.push([{ span: width, ids: [id] }]);
    }
  }
  return rows;
}
