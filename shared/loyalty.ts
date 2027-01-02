import { z } from "zod";

export const themes = ["coffee", "citrus", "bloom", "forest", "ocean", "midnight"] as const;
export const maxGoal = 30;
export const programSettings = z.object({
  reward: z.string().trim().min(1).max(70).regex(/^[^\x00-\x1f]+$/),
  goal: z.number().int().min(1).max(maxGoal),
  theme: z.enum(themes),
  active: z.boolean(),
});
export type Settings = z.infer<typeof programSettings>;
export type Program = Settings & { id: string; version: number };
export type Dashboard = { business: string; program: Program | null; members: number; redeemed: number };
export type Balance = { stamps: number; rewards: number };
export type Checkout = Balance & { id: string; stampOnly?: boolean };
export type OfflinePass = { code: string; expiresAt: number };
export const checkoutDigits = 6;
// Only previously saved, stamp-only passes can still have eight digits.
// They expire within 24 hours or are replaced on the next online sync.
export const checkoutPattern = /^(?:[0-9]{6}|0[0-9]{7})$/;
export function formatCheckoutCode(code: string) {
  const half = code.length / 2;
  return code.slice(0, half) + " " + code.slice(half);
}
export type LoyaltyCustomer = {
  email: string;
  name: string | null;
  card: (Balance & { redeemed: number }) | null;
};
export type CustomerMatches = { customers: LoyaltyCustomer[]; more: boolean };
export type StampDetail = { addedAt: string; requestedAt: string | null };
export type Wallet = {
  business: string;
  program: Program;
  member: (Balance & {
    email: string; code: string | null; seconds: number; request: StampRequest | null;
    offlinePass: OfflinePass | null;
    stampDetails: StampDetail[];
  }) | null;
};

// Keep a completed card visible until redemption or the first stamp on the next card.
export function visibleStamps({ stamps, rewards }: Balance, goal: number) {
  return stamps || (rewards ? goal : 0);
}

export const loyaltyTermsVersion = "2";
export const requestMinutes = 15;
export type RequestStatus = "pending" | "approved" | "declined" | "cancelled" | "expired";
export type StampRequest = { id: string; status: RequestStatus; requestedAt: string };
export type Visit = StampRequest & Balance & {
  guest: boolean;
  email: string;
  firstName: string | null;
  lastName: string | null;
  birthday: string | null;
  resolvedAt: string | null;
};
export type RequestBoard = { program: Program | null; pending: Visit[]; recent: Visit[] };
