import React from "react";
import type { Program, Settings } from "./loyalty";

export const background = "#f7f6f3";
export const iconSizes = [180, 192, 512] as const;
type IconSize = typeof iconSizes[number];
type Theme = Settings["theme"];
export const iconPath = (theme: Theme, size: IconSize) => `/api/public/loyalty/icons/${theme}/${size}.png`;

// Safari can read these before the customer session loads. No member data or
// temporary codes belong in the icon, title, or saved launch URL.
export function LoyaltyHead({ program, business }: { program: Program; business: string }) {
  return <>
    <title>{business}</title>
    <meta name="theme-color" content={background}/>
    <meta name="mobile-web-app-capable" content="yes"/>
    <meta name="apple-mobile-web-app-capable" content="yes"/>
    <meta name="apple-mobile-web-app-title" content={business}/>
    <meta name="apple-mobile-web-app-status-bar-style" content="default"/>
    <link rel="apple-touch-icon" sizes="180x180" href={iconPath(program.theme, 180)}/>
    <link rel="manifest" href={`/api/public/loyalty/${program.id}/manifest.webmanifest`}/>
  </>;
}
