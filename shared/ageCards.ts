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
    id: "age-teens", minAge: 13, maxAge: 17, image: "/images/birthday/age-teens.jpg", background: "purple-haze",
    message: "Another year, another level up. Turn the music up, enjoy your day and celebrate your way!",
  },
  {
    id: "age-seniors", minAge: 60, image: "/images/birthday/age-seniors.jpg", background: "#cfe3d3",
    message: "Wishing you a beautiful day with the people you love, and a year of good health and happy moments. It's a pleasure to celebrate with you.",
  },
] as const satisfies readonly AgeCard[];

export type AgeCardId = (typeof ageCards)[number]["id"];

// Each library offers more artwork for one age group. A choice keeps the age rule of
// that group and is saved in its theme slot.
export const toddlerDesigns = [
  {
    id: "dino", image: "/images/birthday/toddler-dino.gif", background: "#d4f0ce",
    message: "Stomp, stomp, hooray! Sending you a dinosaur-sized hug and a big birthday roar!",
  },
  {
    id: "train", image: "/images/birthday/toddler-train.gif", background: "#cfe8fc",
    message: "Choo choo! Here comes the birthday train, carrying a whole car full of hugs just for you.",
  },
  {
    id: "whale", image: "/images/birthday/toddler-whale.gif", background: "#bdf1ed",
    message: "Splish, splash, make a wish! A little whale and three tiny fish are sending you birthday kisses.",
  },
  {
    id: "bunny", image: "/images/birthday/toddler-bunny.gif", background: "#ffd5e6",
    message: "Peekaboo! A little bunny popped out to wish you a day full of giggles and birthday surprises.",
  },
  {
    id: "moon", image: "/images/birthday/toddler-moon.gif", background: "#dcd7ff",
    message: "The moon is smiling and the stars are shining just for you. Sweet birthday wishes, little one!",
  },
  {
    id: "hatch", image: "/images/birthday/toddler-hatch.gif", background: "#b9e6c4",
    message: "Tap, tap, crack! Look who hatched just in time to wish you a very happy birthday!",
  },
  {
    id: "ducks", image: "/images/birthday/toddler-ducks.gif", background: "#a5dcec",
    message: "Quack, quack, hooray! The whole duck family paddled over to wish you a splashy, happy day.",
  },
  {
    id: "friends", image: "/images/birthday/toddler-friends.gif", background: "#ffe0a3",
    message: "All aboard! Bear, Bunny and Chick are on their way with a birthday cake made just for you.",
  },
  {
    id: "letters", image: "/images/birthday/toddler-letters.gif", background: "#d9c9fa",
    message: "Hop, wiggle, jump! Even the letters are dancing because today is your birthday.",
  },
  {
    id: "lion", image: "/images/birthday/toddler-lion.gif", background: "#ffc38a",
    message: "Take a big breath, make a wish and blow! We hope your birthday is a roaring good time.",
  },
  {
    id: "kitty", image: "/images/birthday/toddler-kitty.gif", background: "#ffddd2",
    message: "Peekaboo! A little kitten and a big strawberry cake are here to say happy birthday to you!",
  },
  {
    id: "honey", image: "/images/birthday/toddler-honey.gif", background: "#d6f4db",
    message: "Buzz, buzz! Two little bees are flying by your birthday cake to give you a big birthday hug.",
  },
  {
    id: "cupcakes", image: "/images/birthday/toddler-cupcakes.gif", background: "#ebdcff",
    message: "Wiggle, giggle, clap along! Three little cupcakes are dancing to your birthday song.",
  },
  {
    id: "ellie", image: "/images/birthday/toddler-ellie.gif", background: "#ffe8ba",
    message: "Ellie brought a big balloon and a cake with stars for you. Hip, hip, hooray for your special day!",
  },
  {
    id: "starlight", image: "/images/birthday/toddler-starlight.gif", background: "#d9daff",
    message: "A rainbow cake floats through the sky. Make a little wish as the stars twinkle by!",
  },
] as const;

export const kidsDesigns = [
  {
    id: "arcade", image: "/images/birthday/kids-arcade.gif", background: "#cfc7ff",
    message: "Level up! You've unlocked a brand new age. Go collect all the cake, high scores and bonus fun.",
  },
  {
    id: "band", image: "/images/birthday/kids-band.gif", background: "#f3c6ee",
    message: "One, two, three, four! The monster band is playing your song, so turn it up and have a monster of a birthday.",
  },
  {
    id: "skate", image: "/images/birthday/kids-skate.gif", background: "#ffd9a0",
    message: "Drop in, hang on and have a blast! We hope your birthday is full of big tricks and even bigger treats.",
  },
  {
    id: "lab", image: "/images/birthday/kids-lab.gif", background: "#b5e8d8",
    message: "Mix one part cake with two parts fun, then add a big splash of giggles. The result? Your best birthday ever!",
  },
  {
    id: "hero", image: "/images/birthday/kids-hero.gif", background: "#b9dcff",
    message: "Zoom, pow, hooray! Every hero deserves a super day, and today is all about you.",
  },
  {
    id: "pirate", image: "/images/birthday/kids-pirate.gif", background: "#ffdab1",
    message: "Ahoy, birthday captain! Your treasure map leads straight to cake, laughter, and a whole year of adventures.",
  },
  {
    id: "goal", image: "/images/birthday/kids-goal.gif", background: "#b3f2d9",
    message: "The crowd goes wild! We’re cheering for you today and for every goal you chase this year.",
  },
  {
    id: "dragon", image: "/images/birthday/kids-dragon.gif", background: "#e5d4ff",
    message: "A little dragon flew all this way to light your candle. Close your eyes and make a big birthday wish!",
  },
  {
    id: "racer", image: "/images/birthday/kids-racer.gif", background: "#ffe09a",
    message: "Ready, set, celebrate! Take a victory lap and make a pit stop for birthday cake.",
  },
  {
    id: "reef", image: "/images/birthday/kids-reef.gif", background: "#b9ebff",
    message: "The whole ocean lit up for your birthday! Dive into a year full of bright surprises.",
  },
  {
    id: "roar", image: "/images/birthday/kids-roar.gif", background: "#ffe59c",
    message: "Who’s hiding behind the chocolate cake? It’s a tiny T. rex with a great big birthday ROAR just for you!",
  },
  {
    id: "unicorn", image: "/images/birthday/kids-unicorn.gif", background: "#ead4ff",
    message: "Here comes your birthday cake with colorful frosting and a sprinkle of magic. Quick, make a wish!",
  },
  {
    id: "launch", image: "/images/birthday/kids-launch.gif", background: "#cdd5ff",
    message: "Cake launch in three, two, one! Save a slice for the moon and have a stellar birthday!",
  },
  {
    id: "truck", image: "/images/birthday/kids-truck.gif", background: "#bcecff",
    message: "Beep, beep! A whole truckload of birthday cake is heading your way. Hope you brought a big fork!",
  },
  {
    id: "castle", image: "/images/birthday/kids-castle.gif", background: "#f3d4fc",
    message: "The castle is made of cake, the towers are covered in frosting, and the fireworks are all for you!",
  },
] as const;

export const teenDesigns = [
  {
    id: "vinyl", image: "/images/birthday/teen-vinyl.gif", background: "#e5f99e",
    message: "You pick the playlist today. Hope your birthday is one you’ll want to put on repeat!",
  },
  {
    id: "afterglow", image: "/images/birthday/teen-afterglow.gif", background: "#f8cfca",
    message: "Here’s to late sunsets, long talks with your favorite people, and a year of places you’ve never been.",
  },
  {
    id: "collage", image: "/images/birthday/teen-collage.gif", background: "#ffc6e2",
    message: "Hope your camera roll fills up with birthday moments that still make you laugh a year from now.",
  },
  {
    id: "swish", image: "/images/birthday/teen-swish.gif", background: "#ffcf9f",
    message: "Take the shot. Try the thing you’ve been thinking about. We’re cheering for you all year!",
  },
  {
    id: "orbit", image: "/images/birthday/teen-orbit.gif", background: "#c6ccff",
    message: "Another trip around the sun! Hope the next one takes you somewhere you’ve always wanted to go.",
  },
  {
    id: "neon", image: "/images/birthday/teen-neon.gif", background: "#d1c4ff",
    message: "Turn the lights down and the music up. Those candles are all yours. Make a wish!",
  },
  {
    id: "velvet", image: "/images/birthday/teen-velvet.gif", background: "#ffd1de",
    message: "A little love, a lot of frosting, and a whole day to do your favorite things with your favorite people.",
  },
  {
    id: "quest", image: "/images/birthday/teen-quest.gif", background: "#bcefe5",
    message: "Birthday quest unlocked! Grab a slice, collect your crew, and pick your next adventure.",
  },
  {
    id: "popart", image: "/images/birthday/teen-popart.gif", background: "#ffdf80",
    message: "You get the first slice and the last word on what to do today. Make it a birthday to remember!",
  },
  {
    id: "sundae", image: "/images/birthday/teen-sundae.gif", background: "#baf4df",
    message: "Cake or ice cream? Today you get both. Hope your birthday comes with extra sprinkles!",
  },
  {
    id: "kicks", image: "/images/birthday/teen-kicks.gif", background: "#c5d7ff",
    message: "Lace up your favorite kicks and head out with your crew. The whole day is yours!",
  },
  {
    id: "boba", image: "/images/birthday/teen-boba.gif", background: "#ffdbdc",
    message: "Your favorite drink, extra boba, and a whole afternoon with your friends. Sounds like a birthday worth sipping slowly.",
  },
  {
    id: "cinema", image: "/images/birthday/teen-cinema.gif", background: "#ffddae",
    message: "You pick the movie, the snacks, and who gets the seat next to you. Happy birthday, star of the show!",
  },
  {
    id: "tide", image: "/images/birthday/teen-tide.gif", background: "#c3efe8",
    message: "Wishing you a birthday that feels like catching the perfect wave. Enjoy every second of the ride!",
  },
  {
    id: "wings", image: "/images/birthday/teen-wings.gif", background: "#e0d0ff",
    message: "Make a wish for something you’ve always wanted to try. This could be the year you spread your wings.",
  },
] as const;

export const seniorDesigns = [
  {
    id: "garden", image: "/images/birthday/senior-garden.gif", background: "#f6d9cd",
    message: "Sending a birthday bouquet and warm wishes for a year filled with the people and places you love.",
  },
  {
    id: "coast", image: "/images/birthday/senior-coast.gif", background: "#b9e4db",
    message: "Wishing you sunshine, a fair wind, and good company wherever this next year takes you.",
  },
  {
    id: "gilded", image: "/images/birthday/senior-gilded.gif", background: "#f1dfb2",
    message: "Here’s to you and all the lives you brighten. May you feel just as celebrated today.",
  },
  {
    id: "candles", image: "/images/birthday/senior-candles.gif", background: "#f3c5ce",
    message: "May the stories around your birthday table last long after the last slice of cake is gone.",
  },
  {
    id: "alpine", image: "/images/birthday/senior-alpine.gif", background: "#c5e4ef",
    message: "Wishing you a beautiful birthday and a year of new discoveries, close to home and farther afield.",
  },
  {
    id: "cherry", image: "/images/birthday/senior-cherry.gif", background: "#c2eee4",
    message: "We saved you the slice with the cherry on top. Hope your birthday brings a few more sweet surprises!",
  },
  {
    id: "midnight", image: "/images/birthday/senior-midnight.gif", background: "#d1d9eb",
    message: "A little sparkle for your special day. Here’s to happy memories and all the ones you’ve yet to make.",
  },
  {
    id: "lemon", image: "/images/birthday/senior-lemon.gif", background: "#ffedb1",
    message: "Sending you a slice of sunshine and warm wishes for a bright and happy year ahead.",
  },
  {
    id: "tea", image: "/images/birthday/senior-tea.gif", background: "#f4d4c6",
    message: "Wishing you time for a second cup, another slice, and a long conversation with someone you love.",
  },
  {
    id: "rainbow", image: "/images/birthday/senior-rainbow.gif", background: "#dfd9ff",
    message: "Make a wish and blow out the candles! May your year be as colorful as the cake.",
  },
] as const;

export type AgeCardColor = "boys" | "girls" | "men" | "women";
type PairedDesignId = (typeof toddlerDesigns)[number]["id"] | "age-toddlers"
  | (typeof kidsDesigns)[number]["id"] | "age-kids"
  | (typeof teenDesigns)[number]["id"] | "age-teens"
  | (typeof seniorDesigns)[number]["id"] | "age-seniors";

// The saved cover stays the identity of the design and the fallback for an
// unspecified preference. The alternate shares its message and crop.
const alternateColors: Record<PairedDesignId, [AgeCardColor, string]> = {
  "age-toddlers": ["boys", "#cce9ff"],
  "dino": ["girls", "#fbd2eb"],
  "train": ["girls", "#ffdaef"],
  "whale": ["girls", "#ffd9f2"],
  "bunny": ["boys", "#c3eaff"],
  "moon": ["boys", "#cbeaff"],
  "hatch": ["girls", "#ffd4ea"],
  "ducks": ["girls", "#fad2f3"],
  "friends": ["girls", "#ffdeed"],
  "letters": ["boys", "#c9efff"],
  "lion": ["girls", "#ffcedf"],
  "kitty": ["boys", "#cceaff"],
  "honey": ["girls", "#ffe0f2"],
  "cupcakes": ["boys", "#c7edff"],
  "ellie": ["girls", "#ffdeef"],
  "starlight": ["boys", "#c9e8ff"],
  "age-kids": ["girls", "#f1cef6"],
  "arcade": ["girls", "#ffcde7"],
  "band": ["boys", "#b9e5ff"],
  "skate": ["girls", "#fdd6ec"],
  "lab": ["girls", "#f0ceff"],
  "hero": ["girls", "#fbcfed"],
  "pirate": ["girls", "#f9d6ff"],
  "goal": ["girls", "#ffd3e9"],
  "dragon": ["boys", "#b9e6ff"],
  "racer": ["girls", "#ffd0ea"],
  "reef": ["girls", "#efd2ff"],
  "roar": ["girls", "#ffdaed"],
  "unicorn": ["boys", "#b9eaff"],
  "launch": ["girls", "#f1cbff"],
  "truck": ["girls", "#ffdaef"],
  "castle": ["boys", "#c1e8ff"],
  "age-teens": ["boys", "#a6dfff"],
  "vinyl": ["girls", "#ffd0ed"],
  "afterglow": ["boys", "#b9e3ff"],
  "collage": ["boys", "#b2e4ff"],
  "swish": ["girls", "#ffd3f3"],
  "orbit": ["girls", "#f8cdf1"],
  "neon": ["boys", "#b9e5ff"],
  "velvet": ["boys", "#c6e7ff"],
  "quest": ["girls", "#ffd3f2"],
  "popart": ["girls", "#ffd1ea"],
  "sundae": ["girls", "#ffe1f0"],
  "kicks": ["girls", "#edd3ff"],
  "boba": ["boys", "#beefe8"],
  "cinema": ["girls", "#ffd3e5"],
  "tide": ["girls", "#ffdad2"],
  "wings": ["boys", "#bde3ff"],
  "age-seniors": ["women", "#efd3df"],
  "garden": ["men", "#c6e1e8"],
  "coast": ["women", "#f3d5d8"],
  "gilded": ["women", "#edcddd"],
  "candles": ["men", "#c7dcea"],
  "alpine": ["women", "#f2d5ec"],
  "cherry": ["men", "#c0dceb"],
  "midnight": ["women", "#e9cee7"],
  "lemon": ["women", "#f7d8de"],
  "tea": ["men", "#cadfe9"],
  "rainbow": ["men", "#c5e8eb"],
};

function colorPair<Id extends PairedDesignId>({ id, image, background }: { id: Id; image: string; background: string }) {
  const [color, frame] = alternateColors[id];
  const [male, female] = color === "men" || color === "women" ? ["men", "women"] as const : ["boys", "girls"] as const;
  const original = { image, background, color: color === male ? female : male };
  const alternate = { image: image.replace(/\.(gif|jpg)$/, `-${color}.$1`), background: frame, color };
  const versions = color === male ? [alternate, original] : [original, alternate];
  return { id, original, alternate, versions };
}

const nursery = ageCards.find(card => card.id === "age-toddlers")!;
const rocket = ageCards.find(card => card.id === "age-kids")!;
const disco = ageCards.find(card => card.id === "age-teens")!;
const landscape = ageCards.find(card => card.id === "age-seniors")!;
export const toddlerColorPairs = [nursery, ...toddlerDesigns].map(colorPair);
export const kidsColorPairs = [rocket, ...kidsDesigns].map(colorPair);
export const teenColorPairs = [disco, ...teenDesigns].map(colorPair);
export const seniorColorPairs = [landscape, ...seniorDesigns].map(colorPair);
export const allColorPairs = [...toddlerColorPairs, ...kidsColorPairs, ...teenColorPairs, ...seniorColorPairs];

export function colorPairsFor(group?: string) {
  if (group === "age-toddlers") return toddlerColorPairs;
  if (group === "age-kids") return kidsColorPairs;
  if (group === "age-teens") return teenColorPairs;
  if (group === "age-seniors") return seniorColorPairs;
}

export function ageColors(group: string | undefined, image?: string | null) {
  return colorPairsFor(group)?.find(pair => pair.original.image === image);
}

// The artwork changes with the preview/recipient. Keep any custom frame color.
export function ageArtwork(group: string | undefined, image: string | null | undefined, background: string | undefined, color?: AgeCardColor) {
  const pair = ageColors(group, image);
  const version = pair?.versions.find(item => item.color === color);
  if (!pair || !version) return;
  return {
    image: version.image,
    background: !background || background === pair.original.background ? version.background : background,
  };
}

export type AgeDesign = Pick<AgeCard, "id" | "image" | "background" | "message">;

/** Artwork to choose from, by age group. Groups without a library keep their one design. */
export const ageDesigns: Partial<Record<string, readonly AgeDesign[]>> = {
  "age-toddlers": toddlerDesigns,
  "age-kids": kidsDesigns,
  "age-teens": teenDesigns,
  "age-seniors": seniorDesigns,
} satisfies Partial<Record<AgeCardId, readonly AgeDesign[]>>;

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
