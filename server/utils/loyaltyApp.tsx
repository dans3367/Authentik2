import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { Illustration } from "@shared/loyaltyArtwork";
import type { Program, Settings } from "@shared/loyalty";
import { background, iconPath, iconSizes, LoyaltyHead } from "@shared/loyaltyHead";

export { iconSizes };
type IconSize = typeof iconSizes[number];
type Theme = Settings["theme"];

export function loyaltyHead(program: Program, business: string) {
  return renderToStaticMarkup(<LoyaltyHead program={program} business={business}/>);
}

export function loyaltyManifest(program: Program, business: string) {
  const path = `/rewards/${program.id}`;
  return {
    id: path,
    name: business,
    short_name: business,
    start_url: path,
    scope: path,
    display: "standalone",
    theme_color: background,
    background_color: background,
    icons: iconSizes.map(size => ({
      src: iconPath(program.theme, size), sizes: `${size}x${size}`, type: "image/png",
    })),
  };
}

// Only six built-in illustrations and three validated output sizes are accepted.
const icons = new Map<string, Promise<Buffer>>();
export function loyaltyIcon(theme: Theme, size: IconSize) {
  const key = iconPath(theme, size);
  const existing = icons.get(key);
  if (existing) return existing;
  const svg = renderToStaticMarkup(<Illustration theme={theme} iconSize={size}/>);
  const image = sharp(Buffer.from(svg)).removeAlpha().png().toBuffer();
  icons.set(key, image);
  image.catch(() => icons.delete(key));
  return image;
}
