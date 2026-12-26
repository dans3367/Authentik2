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
  sundae: {
    industry: "Dessert menu", kicker: "Fresh this week", headline: "Save room for dessert",
    intro: "Three cold treats, made in small batches at the shop.",
    products: [
      ["Mini cone box", "A dozen little waffle cones in berry, mango and vanilla.", "$28", "sundae"],
      ["Strawberry swirl", "Two scoops of strawberry and sweet cream in a sugar cone.", "$6.50", "frost"],
      ["Panna cotta jars", "Set vanilla cream with fresh strawberries. Pack of four.", "$18", "parfait"],
    ],
    closing: "Order by noon and pick up the same day.", action: "Order dessert",
  },
  sprout: {
    industry: "Houseplants", kicker: "New in the greenhouse", headline: "Bring home something green",
    intro: "Easygoing plants for bright corners and busy people.", cover: "Rows of young seedlings",
    products: [
      ["Baby rubber plant", "Glossy leaves · Medium light\nWater every ten days", "$24", "sprout"],
      ["Desk cactus", "Terracotta pot · Full sun\nWater once a month", "$16", "cactus"],
      ["Potted aloe", "Mint ceramic pot · Bright light\nWater every two weeks", "$19", "aloe"],
    ],
    closing: "Every plant comes with a care card.", action: "Shop all plants",
  },
  nook: {
    industry: "Furniture collection", kicker: "The home edit", headline: "Make room for comfort",
    intro: "Pieces to sink into, from a quiet reading chair to a sofa for everyone.", cover: "Living room with a yellow armchair",
    products: [
      ["The Reading Chair", "Button-tufted ivory linen on painted wood legs.", "$420", "nook"],
      ["The Evening Sofa", "Deep green velvet with room for three.", "$1,280", "velvet"],
      ["The Sunday Bed", "An upholstered headboard with a matching bench.", "$1,650", "drift"],
    ],
    closing: "Visit the showroom to try each piece and take home fabric samples.", action: "See the collection",
  },
  muse: {
    industry: "Fashion accessories", kicker: "The accessories edit", headline: "Finish the look",
    intro: "Four pieces that work as hard as your favorite coat.", cover: "Shopper in a burgundy coat and sunglasses",
    products: [
      ["Round Sunglasses", "Green lenses · Gold frame", "$140", "optic"],
      ["City Backpack", "Navy canvas · Padded sleeve", "$165", "range"],
      ["Heritage Watch", "Cream dial · Leather strap", "$390", "tempo"],
      ["Pearl Necklace", "Single strand · Gift boxed", "$220", "facet"],
    ],
    closing: "Need a hand choosing? Book a styling appointment.", action: "Shop accessories",
  },
  stack: {
    industry: "Takeout menu", kicker: "Hot off the grill", headline: "Come hungry",
    intro: "Three big favorites, ready when you are.", cover: "A table spread with plates of food",
    products: [
      ["Double stack", "Two patties, cheddar, pickles and house sauce.", "$13", "stack"],
      ["Margherita pie", "Blistered crust, mozzarella and fresh basil.", "$16", "slice"],
      ["Taco trio", "Roasted chickpeas, avocado and a squeeze of lime.", "$12", "masa"],
    ],
    closing: "Order ahead and skip the line.", action: "Start your order",
  },
  spritz: {
    industry: "Drinks menu", kicker: "After five", headline: "The evening pour",
    intro: "Something cold, something red and something without the buzz.", cover: "Three cocktails on a bar",
    products: [
      ["Amber draft", "A malty pint poured fresh from the tap.", "$8", "malt"],
      ["Vineyard red", "Dark cherry and a little oak, by the glass.", "$14", "cellar"],
      ["Zero-proof jars", "Pressed fruit and garden greens. No alcohol.", "$9", "squeeze"],
    ],
    closing: "Tables go quickly on Fridays.", action: "Reserve a table",
  },
  summit: {
    industry: "Outdoor trips", kicker: "This season", headline: "Get out there",
    intro: "Three small-group trips with local guides and gear included.", cover: "Mountain valley under a bright sky",
    products: [
      ["Cabin weekend", "Two nights in the pines\nMeals and firewood included", "$260", "lodge"],
      ["First tracks", "One day on the mountain\nLift pass and lesson", "$145", "alpine"],
      ["Learn to climb", "Three hours on the wall\nShoes and harness included", "$55", "boulder"],
    ],
    closing: "Bring warm layers. We’ll handle the rest.", action: "Pick a date",
  },
  ribbon: {
    industry: "Gift guide", kicker: "The gift guide", headline: "Wrapped and ready",
    intro: "Thoughtful picks for the people who are hard to shop for.", cover: "Pink gift box with a gold ribbon",
    products: [
      ["Chocolate Box", "Assorted truffles and pralines", "$36", "cocoa"],
      ["Evening Candle", "Amber and cedar in glass", "$28", "wick"],
      ["Stoneware Plates", "Set of four in pale blue", "$64", "kiln"],
      ["Botanical Oil", "A few drops for dry skin", "$42", "aura"],
    ],
    closing: "Add a handwritten note at checkout.", action: "Shop all gifts",
  },
  crumb: {
    industry: "Bakery menu", kicker: "Fresh from the oven", headline: "Baked this morning",
    intro: "Come early for the best pick, or order ahead and we’ll set one aside.", cover: "Rustic loaves with an ear of wheat",
    products: [
      ["Chocolate layer cake", "Dark sponge, glossy ganache and piped buttercream. Serves ten.", "$48", "torte"],
      ["Blueberry French toast", "Thick-cut brioche with banana and maple syrup.", "$13", "brunch"],
      ["Tea and two cookies", "A mug of milky tea with oat and chocolate chip cookies.", "$7", "steep"],
    ],
    closing: "Whole cakes need a day’s notice.", action: "Order for pickup",
  },
};

// These themes' own covers show one of the products, so the header uses another photo.
const coverPhotos: Partial<Record<ProductTheme, keyof typeof themeSamples>> = { sprout: "seedbed", nook: "lounge", stack: "supper" };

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
    photos: [...(cover ? [photo(coverPhotos[theme] ?? theme, 0, cover)] : []), ...products.map(([name, , , key], i) => photo(key, i + 1, name))],
  };
}
