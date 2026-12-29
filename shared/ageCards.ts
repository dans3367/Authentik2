// Optional birthday cards for different ages. A business turns on the groups it
// wants, and everyone else receives the active birthday card.
export interface AgeCard {
  /** Also the key of the saved design in customThemeData.themes. */
  id: string;
  minAge: number;
  maxAge?: number;
  image: string;
  background: string;
  message: string;
}

export const ageCards = [
  {
    id: "age-toddlers", minAge: 0, maxAge: 4, image: "/images/birthday/age-toddlers.gif", background: "#ffe3c2",
    message: "Hip hip hooray, it's your special day! We hope it's full of cake, cuddles and giggles.",
  },
  {
    id: "age-kids", minAge: 5, maxAge: 12, image: "/images/birthday/age-kids.gif", background: "#c9c6f0",
    message: "3, 2, 1... blast off! We hope your birthday is out of this world, with lots of cake and even more fun.",
  },
  {
    id: "age-teens", minAge: 13, maxAge: 19, image: "/images/birthday/age-teens.jpg", background: "purple-haze",
    message: "Another year, another level up. Turn the music up, enjoy your day and celebrate your way!",
  },
  {
    id: "age-seniors", minAge: 60, image: "/images/birthday/age-seniors.jpg", background: "#cfe3d3",
    message: "Wishing you a beautiful day with the people you love, and a year of good health and happy moments. It's a pleasure to celebrate with you.",
  },
] as const satisfies readonly AgeCard[];

export type AgeCardId = (typeof ageCards)[number]["id"];

export function findAgeCard(template?: string | null): AgeCard | undefined {
  return ageCards.find(({ id }) => id === template);
}

export function isAgeCardList(value: unknown): value is AgeCardId[] {
  return Array.isArray(value) && value.every((id) => typeof id === "string" && !!findAgeCard(id));
}

/**
 * The age someone turns on the birthday closest to `today`. A card sent a few days
 * early or late should match the birthday it celebrates.
 */
export function birthdayAge(birthday?: string | null, today = new Date()): number | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthday ?? "");
  if (!match) return;
  const [year, month, day] = match.slice(1).map(Number);
  const born = new Date(Date.UTC(year, month - 1, day));
  if (born.getUTCMonth() !== month - 1 || born.getUTCDate() !== day) return;
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  if (born.getTime() > now) return;
  const distance = (candidate: number) => Math.abs(Date.UTC(candidate, month - 1, day) - now);
  const thisYear = today.getFullYear();
  const closest = [thisYear - 1, thisYear, thisYear + 1].reduce((a, b) => (distance(b) < distance(a) ? b : a));
  return Math.max(0, closest - year);
}

interface CardSettings {
  emailTemplate?: string | null;
  ageCardGroups?: string[] | null;
}

interface Birthdays {
  birthday?: string | null;
  dateOfBirth?: string | null;
}

/** Choose the card for a customer. Without a usable birth date, send the active card. */
export function birthdayTemplateFor(settings: CardSettings, contact: Birthdays, today?: Date): string {
  const active = settings.emailTemplate || "default";
  if (!settings.ageCardGroups?.length) return active;
  const age = birthdayAge(contact.birthday || contact.dateOfBirth, today);
  if (age === undefined) return active;
  const card = (ageCards as readonly AgeCard[]).find(({ minAge, maxAge = Infinity }) => age >= minAge && age <= maxAge);
  return card && settings.ageCardGroups.includes(card.id) ? card.id : active;
}
