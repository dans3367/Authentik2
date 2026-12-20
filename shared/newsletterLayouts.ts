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
} satisfies Record<NewsletterTheme, { label: string; Layout: React.ComponentType<LetterLayoutProps> }>;
