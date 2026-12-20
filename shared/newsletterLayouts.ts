import { collectionLayout } from "./newsletterCollection";
import { BasicLetter } from "./newsletterBasic";
import { PulseLetter } from "./newsletterPulse";
import { MarketLetter } from "./newsletterMarket";
import { FolioLetter } from "./newsletterFolio";
import { SpectrumLetter } from "./newsletterSpectrum";
import type { LetterLayoutProps } from "./newsletterPhoto";
import type { NewsletterTheme } from "./newsletterV2";

export const newsletterLayouts = {
  basic: { label: "Basic", Layout: BasicLetter },
  spectrum: { label: "Spectrum", Layout: SpectrumLetter },
  folio: { label: "Folio", Layout: FolioLetter },
  market: { label: "Market", Layout: MarketLetter },
  pulse: { label: "Pulse", Layout: PulseLetter },
  supper: { label: "Supper", Layout: collectionLayout("supper") },
  roast: { label: "Roast", Layout: collectionLayout("roast") },
  habitat: { label: "Habitat", Layout: collectionLayout("habitat") },
  postcard: { label: "Postcard", Layout: collectionLayout("postcard") },
  still: { label: "Still", Layout: collectionLayout("still") },
  muse: { label: "Muse", Layout: collectionLayout("muse") },
  orbit: { label: "Orbit", Layout: collectionLayout("orbit") },
  gather: { label: "Gather", Layout: collectionLayout("gather") },
  primer: { label: "Primer", Layout: collectionLayout("primer") },
  encore: { label: "Encore", Layout: collectionLayout("encore") },
} satisfies Record<NewsletterTheme, { label: string; Layout: React.ComponentType<LetterLayoutProps> }>;
