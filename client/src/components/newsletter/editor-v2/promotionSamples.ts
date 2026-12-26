import type { ProductTheme } from "@shared/newsletterV1";
import type { Draft } from "@shared/newsletterV2";
import { coverPlaceholder } from "@shared/newsletterPhoto";
import { themeSamples } from "./themeSamples";

type Sample = {
  industry: string;
  kicker: string;
  headline: string;
  intro: string;
  cover?: string;
  products: [name: string, description: string, price: string, photo: string][];
  closing: string;
  action: string;
};

export const promotionSamples: Record<ProductTheme, Sample> = {
  market: {
    industry: "Sneaker shop", kicker: "Weekend drop", headline: "Fresh kicks.",
    intro: "New pairs just landed. Pick your color and find your size.",
    products: [
      ["Cherry Runner", "Red mesh · Race day", "$95", "market"],
      ["Citrus Air", "Apricot · Everyday", "$120", "1600185365926-3a2ce3cdb9eb"],
      ["Honey Low", "Wheat suede · Street", "$85", "1549298916-b41d501d3772"],
      ["Night Shift", "Black leather · Court", "$110", "1543508282-6319a3e2621f"],
    ],
    closing: "Between sizes? Reply for a fit check.", action: "Shop the collection",
  },
  pulse: {
    industry: "Class passes", kicker: "Drop-in passes", headline: "Pick your pace",
    intro: "One class at a time. No membership required.", cover: "Barbell training",
    products: [
      ["Strength Club", "Mon · 6 pm · 45 min\nSmall-group barbell coaching.", "$22 / class", "iron"],
      ["Track Speed", "Wed · 7 am · 30 min\nShort sprints with recovery laps.", "$15 / class", "sprint"],
      ["Slow Flow", "Sat · 9 am · 60 min\nStretch out on the terrace.", "$18 / class", "balance"],
    ],
    closing: "Choose a session and we’ll save your spot.", action: "Book a class",
  },
  roast: {
    industry: "Coffee menu", kicker: "At the bar", headline: "The coffee flight",
    intro: "Three ways to try our house roast, from a short pour to a long sip.", cover: "Fresh coffee and latte art",
    products: [
      ["Double espresso", "Dark chocolate, toasted almond · 2 oz", "$3.50", "1510591509098-f4fdc6d0ff04"],
      ["Maple latte", "Steamed milk, Vermont maple · 8 oz", "$5.25", "1509042239860-f550ce710b93"],
      ["Iced mocha", "Cocoa, cold foam, espresso · 12 oz", "$5.75", "1461023058943-07fcbe16d735"],
    ],
    closing: "Order ahead and pick up at the counter.", action: "Start an order",
  },
  habitat: {
    industry: "Property listings", kicker: "Open houses this weekend", headline: "Homes to see this Sunday",
    intro: "Plan a morning of viewings with our neighborhood team.", cover: "Sunlit living room with tall windows",
    products: [
      ["14 Linden Street", "3 beds · 2 baths · 1,840 sq ft\nOpen 10 am – noon", "$685,000", "lounge"],
      ["8 Garden Mews", "2 beds · 2 baths · 1,320 sq ft\nOpen 1 – 3 pm", "$549,000", "drift"],
      ["21 Cedar Lane", "2 beds · 1 bath · 980 sq ft\nOpen 3 – 5 pm", "$425,000", "lodge"],
    ],
    closing: "Prefer a private viewing? Choose a time that suits you.", action: "Schedule a tour",
  },
  postcard: {
    industry: "Travel packages", kicker: "Weekend escapes", headline: "Wish you were here",
    intro: "Take a few days by the water. Each stay includes breakfast for two.",
    products: [
      ["Santorini, Greece", "Two nights in a cliffside suite with a private terrace in Oia.", "From $480", "postcard"],
      ["Venice, Italy", "Three nights on the Grand Canal with a guided walk through Rialto.", "From $620", "rialto"],
      ["Moorea, Polynesia", "Four nights in an overwater bungalow with lagoon kayaks.", "From $980", "lagoon"],
    ],
    closing: "Prices are per couple for the full stay.", action: "Check available dates",
  },
};

// Use local images in the gallery and full-size, absolute URLs in editable drafts.
export function promotionSample(theme: ProductTheme, editable = false): Draft["letter"] {
  const { kicker, headline, intro, products, cover, closing, action } = promotionSamples[theme];
  function photo(key: string, slot: number, alt: string) {
    const existing = Object.hasOwn(themeSamples, key) ? themeSamples[key as keyof typeof themeSamples] : undefined;
    const id = existing && "photoId" in existing ? existing.photoId : key;
    const src = editable ? `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`
      : `/images/${existing ? "newsletter" : "promotion"}-themes/${key}.webp`;
    return { ...coverPlaceholder(src), slot, alt };
  }
  return {
    theme, promotion: true, kicker: kicker.toUpperCase(), headline, intro, closing, action: { label: action, href: "" },
    sections: products.map(([heading, text, price]) => ({ heading, text, price })),
    photos: [...(cover ? [photo(theme, 0, cover)] : []), ...products.map(([name, , , key], i) => photo(key, i + 1, name))],
  };
}
