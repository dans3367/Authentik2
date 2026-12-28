import { z } from "zod";

export const promoFormat = z.enum(["landscape", "square", "portrait"]);
export type PromoFormat = z.infer<typeof promoFormat>;
export const promoRatios = { landscape: "3:2", square: "1:1", portrait: "2:3" } as const;

export const promoImageLimit = 4;
export const promoImageBytes = 5 * 1024 * 1024;
export const promoImageTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
export const promoDescription = z.string().trim().min(3).max(2000);

/** A regular image for a newsletter, with no offer, product references or lettering. */
export const pictureRequest = z.object({ description: promoDescription, format: promoFormat.default("landscape") });

// Shared with the planner so a preset keeps its intent even when the author adds details.
export const polishDesign = "Polish the design with a visibly different layout, stronger headline typography, better alignment and clearer contrast. Keep the product, brand and offer unchanged.";
export const newDesign = "Create a completely new design for this product and offer. Reimagine the scene, palette, composition and typography. Keep the exact wording.";
