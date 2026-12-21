import type { NewsletterTheme } from "@shared/newsletterV2";

interface Sample {
  category: string;
  industry: string;
  photoId: string;
  keywords: string;
  kicker: string;
  headline: string;
  intro: string;
  stories: [string, string][];
  closing: string;
  action: string;
}

// Original Unsplash covers for the local previews in public/images/newsletter-themes.
export const themeSamples = {
  basic: {
    photoId: "1497215728101-856f4ea42174",
    category: "Editorial", industry: "General updates", keywords: "simple clean office team business",
    kicker: "Studio notes", headline: "A new home for the team",
    intro: "Our doors are open on Oak Street. Come by for coffee and a look around the new studio.",
    stories: [["An open afternoon", "Drop in on Friday from two to five. Bring a project you’d like to talk through."],
      ["Getting here", "The studio is a short walk from the station. Look for the blue door next to the florist."]],
    closing: "We’d love to show you around.", action: "Plan a visit",
  },
  spectrum: {
    photoId: "1558655146-9f40138edfeb",
    category: "Editorial", industry: "Creative studios", keywords: "design agency art color blog",
    kicker: "The design desk", headline: "How we found our colors",
    intro: "A walk through the flower market gave us the first three shades of our new identity.",
    stories: [["Back at the studio", "We pulled colors from phone photos and tested them on posters, screens and tiny labels."],
      ["The final palette", "A bright tangerine won the team vote. You’ll see it on our packaging this spring."]],
    closing: "Which color caught your eye?", action: "See the process",
  },
  folio: {
    photoId: "1481627834876-b7833e8f5570",
    category: "Editorial", industry: "Books & culture", keywords: "magazine publishing bookstore writer library",
    kicker: "The Reading Room", headline: "A season of short stories",
    intro: "Three books for the train ride home, chosen by our booksellers.",
    stories: [["On the nightstand", "Mara shares a collection set in seaside towns where everybody knows a little too much."],
      ["An evening together", "Our short fiction club meets Thursday at seven. Bring a story to read aloud."]],
    closing: "See you between the shelves.", action: "Explore the shelf",
  },
  market: {
    photoId: "1542291026-7eec264c27ff",
    category: "Retail", industry: "Online stores", keywords: "ecommerce shop sale product shoes",
    kicker: "Weekend drop", headline: "A fresh pair for summer",
    intro: "Three new colors, one light everyday sneaker. Take a closer look at the collection.",
    stories: [["Cherry red", "A bold finish for the days you want your shoes to do the talking."],
      ["Cloud white", "Soft canvas and clean lines for your everyday rotation."]],
    closing: "Available online and in store this Friday.", action: "Shop the drop",
  },
  pulse: {
    photoId: "1517836357463-d25dfeac3438",
    category: "Wellness", industry: "Gyms & fitness", keywords: "exercise classes training sport workout",
    kicker: "The weekly lineup", headline: "Stronger together",
    intro: "Two new ways to train this week. Pick your session and bring a friend.",
    stories: [["Strength club", "Monday at 6 pm. Learn the fundamentals with our small barbell group."],
      ["Boxing basics", "Wednesday at 7 am. We’ll bring the gloves and help you find your stance."]],
    closing: "Your first class starts here.", action: "Book a spot",
  },
  supper: {
    photoId: "1504674900247-0877df9cc836",
    category: "Food & drink", industry: "Restaurants", keywords: "dining food menu chef catering dinner bistro",
    kicker: "At the table", headline: "The Sunday supper",
    intro: "A long table, the first tomatoes of the season and a menu made for sharing.",
    stories: [["To start", "Garden tomatoes with basil oil, whipped ricotta and warm sourdough."],
      ["From the grill", "Herb-marinated steak with crushed potatoes and a bowl of summer greens."]],
    closing: "Join us this Sunday from six.", action: "Reserve a table",
  },
  roast: {
    photoId: "1495474472287-4d71bcdd2085",
    category: "Food & drink", industry: "Cafés & bakeries", keywords: "cafe coffee bakery tea drinks roaster",
    kicker: "The coffee club", headline: "Meet the house blend",
    intro: "A round, chocolatey cup made for slow mornings and a splash of milk.",
    stories: [["Brew it at home", "Try a medium grind and a four-minute steep in a French press."],
      ["At the counter", "Join our baristas for a free tasting on Saturday from ten until noon."]],
    closing: "The first pour is on us.", action: "Explore the blend",
  },
  habitat: {
    photoId: "1600210492486-724fe5c67fb0",
    category: "Business", industry: "Real estate", keywords: "realtor property homes architecture interior design agents listing",
    kicker: "Open house", headline: "Light on Linden Street",
    intro: "Step inside a restored townhouse with a quiet courtyard and oak floors throughout.",
    stories: [["A room with a view", "Tall windows open onto the garden. The adjoining library gets the last of the afternoon sun."],
      ["Tour the property", "We’re opening the doors on Saturday from 11 am to 2 pm. Private viewings are also available."]],
    closing: "Let’s find a time to walk through.", action: "Schedule a tour",
  },
  postcard: {
    photoId: "1533105079780-92b9be482077",
    category: "Travel & events", industry: "Travel & hotels", keywords: "trip tourism resort hospitality destination vacation",
    kicker: "Island dispatch", headline: "A weekend in Santorini",
    intro: "Two days on foot, from the cliffside paths of Oia to a quiet table by the water.",
    stories: [["Follow the coast", "Start early and take the old path along the caldera. Stop for breakfast in Imerovigli."],
      ["Down to the harbor", "Spend the afternoon beside the fishing boats and stay for a sunset dinner."]],
    closing: "Pack light and bring your walking shoes.", action: "See the itinerary",
  },
  still: {
    photoId: "1540555700478-4be289fbecef",
    category: "Wellness", industry: "Spa & self-care", keywords: "salon beauty skincare yoga massage health retreat",
    kicker: "The spa journal", headline: "Room to breathe",
    intro: "A quieter morning at the studio, with time to linger between treatments.",
    stories: [["The morning ritual", "Begin with a warm towel and a gentle facial, followed by tea in the courtyard."],
      ["A little more time", "We’ve added early appointments on Tuesdays and Thursdays for unhurried visits."]],
    closing: "We’ll have a warm robe waiting.", action: "Book a visit",
  },
  muse: {
    photoId: "1483985988355-763728e1935b",
    category: "Retail", industry: "Fashion & boutique", keywords: "clothing apparel shopping lookbook luxury style jewelry",
    kicker: "The capsule edit", headline: "City in bloom",
    intro: "A small collection of crisp cotton, soft tailoring and unexpected pinks.",
    stories: [["Daylight", "A poplin shirt with a relaxed sleeve. Pair it with our wide-leg trousers."],
      ["After dark", "A silk scarf and a fitted jacket take the same look into the evening."]],
    closing: "Find your favorites in the new collection.", action: "Shop the edit",
  },
  orbit: {
    photoId: "1634017839464-5c339ebe3cb4",
    category: "Business", industry: "Technology", keywords: "tech software startup saas apps product release changelog",
    kicker: "Product release", headline: "Your workspace, in sync.",
    intro: "Shared views and faster search are ready for your whole team.",
    stories: [["Share a view", "Save the filters you use each morning and share the same view with a teammate."],
      ["Find files faster", "Search by project and file type together, then open a result right from the keyboard."]],
    closing: "Give the new tools a try today.", action: "Read the release notes",
  },
  gather: {
    photoId: "1559027615-cd4628902d4a",
    category: "Community", industry: "Nonprofits", keywords: "nonprofit charity donation volunteer community fundraising cause",
    kicker: "Neighborhood news", headline: "Many hands. One garden.",
    intro: "Our first community planting day brought families from all over the neighborhood together.",
    stories: [["A place to grow", "Volunteers built raised beds, cleared the paths and planted the first rows of herbs."],
      ["Join the next shift", "Meet us at the gate on Saturday at nine. We’ll provide gloves, tools and lunch."]],
    closing: "Every hour you give makes a difference.", action: "Volunteer with us",
  },
  primer: {
    photoId: "1503676260728-1c00da094a0b",
    category: "Community", industry: "Education", keywords: "school teachers courses learning college students class",
    kicker: "Classroom notes", headline: "Back to school!",
    intro: "A quick guide for families as we get ready for the first week of term.",
    stories: [["Meet your teachers", "Stop by the library on Monday at 4 pm for introductions and a tour."],
      ["Bring to class", "Pack a notebook, a pencil case and a water bottle labeled with your child’s name."]],
    closing: "We’re looking forward to Monday.", action: "View the calendar",
  },
  encore: {
    photoId: "1470229722913-7c0e2dbbafd3",
    category: "Travel & events", industry: "Music & events", keywords: "concert nightlife festival venue tickets entertainment",
    kicker: "Live this Friday", headline: "After hours",
    intro: "One stage, two local bands and a late set under the lights.",
    stories: [["Doors at 7", "Arrive early for an acoustic set in the courtyard and food from neighborhood vendors."],
      ["Main stage at 9", "The headliners take over the hall for a full electric set. Stay for the vinyl session after."]],
    closing: "We’ll see you on the floor.", action: "Get tickets",
  },
} satisfies Record<NewsletterTheme, Sample>;
