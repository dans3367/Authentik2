import { z } from "zod";

export const promoFormat = z.enum(["landscape", "square", "portrait"]);
export type PromoFormat = z.infer<typeof promoFormat>;
export const promoRatios = { landscape: "3:2", square: "1:1", portrait: "2:3" } as const;

export const promoImageLimit = 4;
export const promoImageBytes = 5 * 1024 * 1024;
export const promoImageTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
export const promoDescription = z.string().trim().min(3).max(2000);
