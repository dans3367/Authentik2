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
  fret: {
    industry: "Music shop", kicker: "New on the floor", headline: "Turn it up",
    intro: "Gear for playing, spinning and listening, all set up and ready to try.", cover: "Music room with guitars and a keyboard",
    products: [
      ["Sunburst acoustic", "Full-size body with a warm, open sound.", "$349", "fret"],
      ["Classic turntable", "Belt drive with a weighted tonearm.", "$229", "vinyl"],
      ["Studio headphones", "Closed back with soft, foldable ear cups.", "$119", "hifi"],
    ],
    closing: "Plug in and play before you buy.", action: "Shop the gear",
  },
  maker: {
    industry: "Craft workshops", kicker: "Weekend workshops", headline: "Make something by hand",
    intro: "Small classes for beginners. We supply the tools and the coffee.", cover: "Craft tools and tape on a blue table",
    products: [
      ["Learn to knit", "Sat · 10 am · 2 hours\nTake home your yarn and needles.", "$45", "skein"],
      ["First pots", "Sat · 1 pm · 3 hours\nThrow two pieces on the wheel.", "$70", "clay"],
      ["Bold acrylics", "Sun · 11 am · 2 hours\nPaint one canvas from start to finish.", "$50", "guide"],
    ],
    closing: "Each class has eight seats.", action: "Save a seat",
  },
  harvest: {
    industry: "Farm shop", kicker: "Picked this week", headline: "Eat the season",
    intro: "Fill your basket with fruit and greens from nearby growers.", cover: "Market stall piled with fruit and vegetables",
    products: [
      ["Juicing oranges", "Sweet and thin-skinned. Five-pound crate.", "$12", "harvest"],
      ["Leafy clementines", "Easy to peel, sold with the stems on. Two-pound bag.", "$8", "clementine"],
      ["Rainbow salad kit", "Avocado, chickpeas, tomatoes and greens for two.", "$15", "nourish"],
    ],
    closing: "Order by Thursday for Saturday pickup.", action: "Fill a basket",
  },
  still: {
    industry: "Spa treatments", kicker: "The treatment menu", headline: "An hour for yourself",
    intro: "Three quiet ways to slow down, with tea before and after.", cover: "Folded towel, candle and pink tulips",
    products: [
      ["Botanical facial", "60 minutes\nA gentle cleanse with warm plant oils.", "$95", "aura"],
      ["Lavender massage", "75 minutes\nSlow pressure for the back, neck and shoulders.", "$120", "lavender"],
      ["Candlelit soak", "45 minutes\nA private bath with salts and soft light.", "$70", "wick"],
    ],
    closing: "Please arrive ten minutes early to settle in.", action: "Book a treatment",
  },
  encore: {
    industry: "Live events", kicker: "On stage this month", headline: "Get tickets",
    intro: "Three nights, three very different crowds.", cover: "Concert crowd facing a glowing stage",
    products: [
      ["Late night set", "Fri · Doors 9 pm\nHouse and disco until close.", "$25", "remix"],
      ["Red Light Dance", "Sat · 8 pm\nA solo show in one act.", "$38", "rhythm"],
      ["Shadow Players", "Sun · 3 pm\nA matinee for all ages.", "$30", "marquee"],
    ],
    closing: "All shows are standing room unless noted.", action: "See the calendar",
  },
  fetch: {
    industry: "Pet care", kicker: "Care for good company", headline: "Happy pets, easy days",
    intro: "Walks, lessons and home visits from people your pets will adore.", cover: "Sunlit trail through the woods",
    products: [
      ["Group walks", "60 minutes on the trail\nPickup and drop-off included", "$24", "fetch"],
      ["Puppy school", "Six weekly lessons\nSit, stay and polite hellos", "$160", "haven"],
      ["Cat visits", "30 minutes at home\nFood, fresh water and play", "$20", "whiskers"],
    ],
    closing: "New here? We start with a free meet and greet.", action: "Book a visit",
  },
  chapter: {
    industry: "Bookshop", kicker: "From the front table", headline: "Read, write, repeat",
    intro: "Small pleasures for people who always carry a book.", cover: "Tall wooden shelves filled with books",
    products: [
      ["The Surprise Stack", "Five secondhand novels chosen by our booksellers.", "$30", "chapter"],
      ["Pen and Notebook", "A smooth fountain pen with a spiral-bound pad.", "$42", "nib"],
      ["Evening Book Club", "Four Thursday meetings, with the books included.", "$65", "thesis"],
    ],
    closing: "Tell us the last book you loved and we’ll find the next one.", action: "Browse the shop",
  },
  brickyard: {
    industry: "Toy shop", kicker: "Playtime picks", headline: "Go on, play",
    intro: "Favorites for rainy days, birthdays and grown-ups who never stopped.", cover: "Pile of colorful building bricks",
    products: [
      ["Classic Chess", "Carved wood · Ages 6 and up", "$45", "gambit"],
      ["Neon Controller", "Wireless · Soft-grip handles", "$59", "console"],
      ["Barnaby Bear", "Plush · Checked bow tie", "$28", "teddy"],
      ["Messy Paint Kit", "Washable · Six bright colors", "$22", "splatter"],
    ],
    closing: "Gift wrapping is free all month.", action: "Shop all toys",
  },
  canvas: {
    industry: "Art prints", kicker: "The print room", headline: "Art for your walls",
    intro: "Four new prints on heavy cotton paper, ready to frame.", cover: "Gallery wall of gilt-framed paintings",
    products: [
      ["Dutch Flowers", "Still life · 16 × 20 in", "$60", "vanitas"],
      ["Ink in Water", "Abstract · 18 × 24 in", "$75", "pigment"],
      ["The Kingfisher", "Wildlife · 12 × 16 in", "$45", "plume"],
      ["Pink Marbling", "Abstract · 12 × 16 in", "$45", "swirl"],
    ],
    closing: "Framing is available in oak or black.", action: "See all prints",
  },
  detour: {
    industry: "Vehicle rentals", kicker: "Rentals by the day", headline: "Take the long way",
    intro: "Pick up the keys in the morning and see where the road goes.", cover: "Open road through red desert rock",
    products: [
      ["The Camper", "Sleeps two, with a stove and bedding.", "$140 / day", "highway"],
      ["The Coupe", "Two doors and plenty of power.", "$190 / day", "garage"],
      ["The City Bike", "Light steel frame, helmet and lock.", "$25 / day", "cadence"],
    ],
    closing: "Free cancellation up to two days before pickup.", action: "Check availability",
  },
  shutter: {
    industry: "Photo sessions", kicker: "Now booking", headline: "Hold on to this one",
    intro: "Relaxed sessions with a photographer who knows when to wait.", cover: "Black camera on a white background",
    products: [
      ["Wedding day", "Eight hours, two photographers and an online gallery.", "$2,400", "promise"],
      ["Friends and family", "One hour outdoors, with twenty edited photos.", "$280", "circle"],
      ["Animal portraits", "Ninety minutes at your home, field or stable.", "$220", "stables"],
    ],
    closing: "Galleries are ready within three weeks.", action: "Choose a date",
  },
  tide: {
    industry: "Water sports", kicker: "Lessons for every level", headline: "Come on in",
    intro: "Small classes, patient coaches and all the gear you need.", cover: "Quiet beach at sunrise",
    products: [
      ["First waves", "Two-hour surf lesson\nBoard and wetsuit included", "$75", "tide"],
      ["Reef dive", "Half day with a guide\nTank and gear included", "$130", "reef"],
      ["Stroke clinic", "Four morning swims\nVideo review with a coach", "$90", "freestyle"],
    ],
    closing: "Not sure where to start? Reply and tell us how you swim.", action: "Find a class",
  },
  blueprint: {
    industry: "Home design services", kicker: "Design packages", headline: "Plan a home that fits",
    intro: "Clear packages, from a first conversation to a finished set of drawings.", cover: "Modern building with sharp white angles",
    products: [
      ["First consultation", "90 minutes on site\nSketches and a written summary", "$250", "latch"],
      ["Room refresh", "One room, two concepts\nLayout, finishes and shopping list", "$1,200", "hush"],
      ["Whole-home design", "Full drawings and 3D views\nPermit set included", "From $9,500", "gleam"],
    ],
    closing: "The consultation fee counts toward any package.", action: "Schedule a call",
  },
  petal: {
    industry: "Florist", kicker: "From the flower bench", headline: "Say it with stems",
    intro: "Seasonal flowers, arranged by hand and ready to give.", cover: "Orange poppies under a blue sky",
    products: [
      ["Blossom branches", "Tall pink cherry stems for a favorite vase.", "$48", "sakura"],
      ["Wedding flowers", "Soft roses and baby’s breath, planned with you.", "From $350", "promise"],
      ["Winter wreath", "Eucalyptus, pine cones and red berries.", "$65", "wreath"],
    ],
    closing: "Order by noon for same-day local delivery.", action: "Send flowers",
  },
  bistro: {
    industry: "Dining events", kicker: "At the long table", headline: "Three nights to remember",
    intro: "Set menus from our kitchen, served to a small room.", cover: "Plated dish on a candlelit restaurant table",
    products: [
      ["Omakase night", "Friday at seven\nTen pieces, chosen by the chef.", "$110", "umami"],
      ["The shared supper", "Saturday at six\nBig platters for the whole table.", "$65", "supper"],
      ["A very late brunch", "Sunday from eleven\nFrench toast, fruit and good coffee.", "$32", "brunch"],
    ],
    closing: "Tell us about any allergies when you book.", action: "Reserve a seat",
  },
  launch: {
    industry: "Digital services", kicker: "Studio packages", headline: "Ship it this quarter",
    intro: "Fixed scopes and clear prices for teams that are ready to move.", cover: "Team working at a table covered with laptops",
    products: [
      ["Website build", "Design and code in four weeks", "$6,000", "syntax"],
      ["Brand sprint", "Name, logo and voice in five days", "$3,500", "spark"],
      ["Team workshop", "One day, one plan, ten people", "$1,800", "compass"],
      ["Remote support", "Ten hours of help each month", "$900", "homebase"],
    ],
    closing: "Need something in between? Reply with your brief.", action: "Book a call",
  },
  rally: {
    industry: "Sports club", kicker: "Courts and lessons", headline: "Your turn to play",
    intro: "Book by the hour. Bring a friend or let us find you a match.", cover: "Floodlit sports field at night",
    products: [
      ["Clay court", "Singles or doubles\nRackets to borrow", "$24 / hour", "baseline"],
      ["Half court", "Indoor basketball\nOpen until 10 pm", "$30 / hour", "dunk"],
      ["Golf lesson", "One-on-one coaching\nClubs included", "$55 / hour", "putt"],
    ],
    closing: "Members can book two weeks ahead.", action: "Book a slot",
  },
  primer: {
    industry: "Lessons & tutoring", kicker: "New term, new skills", headline: "Learn something good",
    intro: "Friendly teachers, small groups and lessons that fit around school.", cover: "Stack of books with an apple on top",
    products: [
      ["Piano for beginners", "Weekly · 30 minutes\nPlay a full song by week six.", "$35 / lesson", "sonata"],
      ["Science lab club", "Saturdays · 2 hours\nHands-on experiments for ages 9 to 12.", "$28 / class", "flask"],
      ["Creative writing", "Six weeks · Online\nFinish and share a short story.", "$120", "margin"],
    ],
    closing: "Your first lesson comes with a free placement chat.", action: "Find a lesson",
  },
  savanna: {
    industry: "Wildlife tours", kicker: "Small-group safaris", headline: "Go where the wild is",
    intro: "Travel with a naturalist and leave plenty of time to watch.", cover: "Giraffe beside a tree at dusk",
    products: [
      ["Zebra plains", "Six days in open grassland\nCamps and game drives included", "From $2,900", "stripes"],
      ["Flamingo lakes", "Four days by the water\nGuided walks at sunrise", "From $1,700", "flamingo"],
      ["Polar bear coast", "Eight days in the north\nHeated vehicle and warm gear", "From $5,400", "arctic"],
    ],
    closing: "Each group has no more than eight guests.", action: "Plan a trip",
  },
  lantern: {
    industry: "City tours", kicker: "Walks with locals", headline: "See the city slowly",
    intro: "Half-day walks with guides who grew up around the corner.", cover: "Lantern-lit street with a pagoda at dusk",
    products: [
      ["Paris at Dawn", "Three hours · Riverside", "$48", "bonsoir"],
      ["Cliffside Italy", "Four hours · Village paths", "$62", "saluti"],
      ["Tiles of Morocco", "Two hours · Old town", "$36", "fountain"],
      ["Bali by Water", "Four hours · Temples", "$55", "pagi"],
    ],
    closing: "Wear good shoes and bring an appetite.", action: "Choose a walk",
  },
  station: {
    industry: "Coworking spaces", kicker: "Space to work", headline: "Room for the whole team",
    intro: "Desks, rooms and a hall, with fast internet and fresh coffee.", cover: "Bright office hallway with glass walls",
    products: [
      ["Day desk", "A quiet seat by the window.", "$25 / day", "basic"],
      ["Team room", "Seats eight, with a screen.", "$45 / hour", "workshop"],
      ["Event hall", "A stage and seats for 120.", "$600 / night", "forum"],
    ],
    closing: "Come by for a tour any weekday.", action: "Book a space",
  },
  lodge: {
    industry: "Holiday stays", kicker: "Quiet places to stay", headline: "Leave the city behind",
    intro: "Three hand-picked homes with a view and nowhere to be.", cover: "Log cabin among tall pines",
    products: [
      ["The Boathouse", "Sleeps four, right on the lake. Rowboat included.", "$210 / night", "moraine"],
      ["The Red Cottage", "Sleeps two, with a wood stove and wide-open hills.", "$135 / night", "outpost"],
      ["The Garden Villa", "Sleeps six, with a pool under the palms.", "$340 / night", "skimmer"],
    ],
    closing: "Stay three nights or more and arrive any day you like.", action: "Check dates",
  },
  gather: {
    industry: "Nonprofit giving", kicker: "Our winter appeal", headline: "Small gifts add up",
    intro: "Choose what your gift does. We’ll put it to work close to home.", cover: "Volunteer in a red shirt at a community event",
    products: [
      ["Fill a pantry box", "Fresh fruit and vegetables for one family.", "$25", "pantry"],
      ["Stock a classroom", "Books, pencils and paper for five students.", "$40", "primer"],
      ["Plant ten trees", "Native saplings for the neighborhood woods.", "$60", "grove"],
    ],
    closing: "Give once or every month. Every amount helps.", action: "Give today",
  },
  vow: {
    industry: "Wedding services", kicker: "For the big day", headline: "Leave the details to us",
    intro: "Rings, flowers and cake from one small team.", cover: "Bride holding a bouquet in soft light",
    products: [
      ["Wedding bands", "A matching pair in polished gold.", "From $680", "promise"],
      ["Ceremony flowers", "Pink blossom for the aisle and tables.", "From $420", "sakura"],
      ["Celebration cake", "Chocolate layers for up to forty guests.", "$350", "ganache"],
    ],
    closing: "Tell us your date and we’ll check it for you.", action: "Start planning",
  },
  glow: {
    industry: "Beauty salon", kicker: "The treatment menu", headline: "Time to unwind",
    intro: "Unhurried treatments, one guest at a time.", cover: "Bright salon with a row of styling chairs",
    products: [
      ["Botanical facial", "60 minutes · Cleanse, massage and a plant-oil finish.", "$95", "aura"],
      ["Candlelit massage", "75 minutes · Warm oil and a quiet room.", "$120", "wick"],
      ["Lavender soak", "45 minutes · A deep bath with dried flowers.", "$70", "lavender"],
    ],
    closing: "Arrive ten minutes early for a cup of tea.", action: "Book a treatment",
  },
  smile: {
    industry: "Health clinic", kicker: "New patients welcome", headline: "Look after yourself",
    intro: "Unrushed appointments with people who listen.", cover: "Bright waiting room with a sofa and plants",
    products: [
      ["Dental check-up", "45 minutes\nExam, cleaning and time for questions", "$90", "smile"],
      ["Nutrition visit", "50 minutes\nA meal plan that suits your week", "$75", "nourish"],
      ["Movement session", "40 minutes\nGentle exercises to take home", "$65", "balance"],
    ],
    closing: "Early and evening appointments are available.", action: "Book a visit",
  },
  ledger: {
    industry: "Accounting services", kicker: "Fixed-fee accounting", headline: "Your books, in order",
    intro: "Clear prices and a real person to call.", cover: "Glass office towers seen from the street",
    products: [
      ["Personal tax return", "Prepared, checked and filed for you.", "$180", "nib"],
      ["Monthly bookkeeping", "Accounts kept current, with a short report.", "$240 / mo", "homebase"],
      ["Planning session", "Ninety minutes on budgets and next steps.", "$320", "compass"],
    ],
    closing: "Not sure what you need? The first call is free.", action: "Talk to us",
  },
  cinema: {
    industry: "Independent cinema", kicker: "Now showing", headline: "A night at the pictures",
    intro: "Three special screenings, one week only.", cover: "Rows of red seats in a dark cinema",
    products: [
      ["The Silent Classics", "Friday at eight\nWith a live pianist in the room.", "$18", "marquee"],
      ["35mm Double Bill", "Saturday at six\nTwo features from the original reels.", "$22", "beam"],
      ["Meet the Director", "Sunday at four\nA preview, then questions from the audience.", "$25", "forum"],
    ],
    closing: "Doors open thirty minutes before each film.", action: "Get tickets",
  },
  brew: {
    industry: "Neighborhood café", kicker: "On the board today", headline: "Come in, sit down",
    intro: "Good coffee and something fresh to go with it.", cover: "Café sign glowing above the counter",
    products: [
      ["Coffee and Cookies", "A big mug and two bakes", "$7", "steep"],
      ["French Toast", "Banana and blueberries", "$13", "brunch"],
      ["The Green Bowl", "Avocado and chickpeas", "$14", "nourish"],
      ["Fresh Smoothie", "Orange, green or berry", "$8", "squeeze"],
    ],
    closing: "Open every day from seven until four.", action: "See the full menu",
  },
  confetti: {
    industry: "Party planning", kicker: "Party packages", headline: "Let’s celebrate",
    intro: "Pick the fun parts. We’ll bring them to you.", cover: "Bright confetti falling against a blue background",
    products: [
      ["Balloon Bunch", "Thirty balloons, any colors", "$45", "confetti"],
      ["Paint Party", "Craft table for ten kids", "$160", "splatter"],
      ["DJ for the Night", "Four hours, lights included", "$380", "remix"],
      ["Firework Finale", "Ten-minute licensed display", "$950", "skyrocket"],
    ],
    closing: "Most dates can be booked two weeks ahead.", action: "Plan a party",
  },
  aloft: {
    industry: "Scenic flights", kicker: "Now boarding", headline: "See it from above",
    intro: "Small aircraft, window seats and very good views.", cover: "Pink clouds seen from above",
    products: [
      ["Balloon Ride", "One hour aloft\nBreakfast after landing", "$220", "aloft"],
      ["Coastal Flight", "45 minutes by plane\nA window for everyone", "$160", "wingtip"],
      ["Night Flight", "Two hours up north\nHot drinks on board", "$340", "aurora"],
    ],
    closing: "Flights depend on the weather. Changing your date is free.", action: "Choose a flight",
  },
  garage: {
    industry: "Car workshop", kicker: "Book your bay", headline: "Ready for the road",
    intro: "Straight answers, fair prices and no surprise extras.", cover: "Yellow van on a desert highway",
    products: [
      ["Full detail", "Inside and out, by hand. Allow one day.", "$180", "garage"],
      ["Welding and repairs", "Exhausts, brackets and bodywork.", "$95 / hr", "forge"],
      ["Road-trip check", "Tires, brakes, fluids and lights.", "$45", "russet"],
    ],
    closing: "Leave the keys with us and we’ll call when it’s done.", action: "Book a service",
  },
  clipper: {
    industry: "Barber shop", kicker: "Walk in or book", headline: "Sharp by lunchtime",
    intro: "Classic cuts, warm towels and no rush.", cover: "Barber chairs in a brick-walled shop",
    products: [
      ["The classic cut", "40 minutes\nWash, cut and style", "$38", "glow"],
      ["Beard trim and oil", "25 minutes\nShaped and conditioned", "$24", "aura"],
      ["Wedding party", "Up to five people\nThe whole shop is yours", "$210", "promise"],
    ],
    closing: "Open late on Thursdays and Fridays.", action: "Save a chair",
  },
  creamery: {
    industry: "Farm dairy", kicker: "Fresh from the farm", headline: "Made with our own milk",
    intro: "Small batches from a herd we know by name.", cover: "Cows in a field at sunset",
    products: [
      ["Vanilla ice cream", "One-pint tub", "$9", "frost"],
      ["Strawberry yogurt", "Four glass jars", "$12", "parfait"],
      ["Chocolate cream cake", "Serves twelve", "$42", "torte"],
    ],
    closing: "Pick up at the farm or find us at the Saturday market.", action: "Order for pickup",
  },
  archive: {
    industry: "Vintage shop", kicker: "Just catalogued", headline: "Good things, found again",
    intro: "Tested, cleaned and ready for another fifty years.", cover: "Drawers full of old photographs and records",
    products: [
      ["Rotary Telephone", "Orange · Rewired", "$85", "hotline"],
      ["Record Player", "Belt drive · New needle", "$190", "vinyl"],
      ["Film Projector", "Working · With one reel", "$240", "beam"],
      ["Compact Camera", "Black · Recent service", "$130", "shutter"],
    ],
    closing: "There is only one of each, so don’t wait too long.", action: "Browse the finds",
  },
  metro: {
    industry: "Bus tours", kicker: "Hop on, hop off", headline: "One ticket, every stop",
    intro: "Ride all day and get off wherever looks good.", cover: "City skyline beside the water",
    products: [
      ["Bridge Loop", "Eight stops along the bay.", "$28", "span"],
      ["Downtown Line", "Theaters, towers and markets.", "$24", "local"],
      ["Neon Night Bus", "The bright lights, after dark.", "$32", "crossing"],
    ],
    closing: "Buses leave every twenty minutes.", action: "Buy a day ticket",
  },
  girder: {
    industry: "Building contractor", kicker: "Now taking bookings", headline: "Built to last",
    intro: "One crew, one schedule and a price agreed up front.", cover: "Curved glass buildings against a blue sky",
    products: [
      ["Groundwork", "Digging, drainage and foundations for homes and small sites.", "From $4,800", "girder"],
      ["Home extension", "Design, permits and construction, managed by one person.", "From $38,000", "gleam"],
      ["Room makeover", "New floors, plaster and paint in about a week.", "From $2,900", "hush"],
    ],
    closing: "Site visits and written quotes are free.", action: "Get a quote",
  },
  airwave: {
    industry: "Recording studio", kicker: "Rooms by the hour", headline: "Press record",
    intro: "Good microphones, quiet rooms and an engineer on call.", cover: "Studio microphone in low light",
    products: [
      ["Mixing session", "With an engineer", "$70 / hr", "remix"],
      ["Piano room", "Tuned every week", "$45 / hr", "sonata"],
      ["Rehearsal room", "Amps included", "$30 / hr", "chorus"],
      ["Vinyl transfer", "Your record, cleaned up", "$25", "vinyl"],
    ],
    closing: "First time here? Come in and hear the rooms.", action: "Book studio time",
  },
  cellar: {
    industry: "Wine tastings", kicker: "At the cellar door", headline: "Pull up a chair",
    intro: "Small tables, generous pours and no wrong answers.", cover: "Golden field at sunset",
    products: [
      ["Vineyard tasting", "Five wines, poured among the vines.", "$35", "cellar"],
      ["Dinner pairing", "Shared plates with a glass for each.", "$85", "supper"],
      ["Red and chocolate", "Three reds, six handmade chocolates.", "$48", "cocoa"],
    ],
    closing: "Guests must be of legal drinking age.", action: "Reserve a tasting",
  },
  masa: {
    industry: "Food truck", kicker: "Find us this weekend", headline: "Eat with your hands",
    intro: "Big flavors from a very small kitchen.", cover: "Crowd at an outdoor festival",
    products: [
      ["Taco plate", "Three tacos\nSlaw, lime and salsa", "$12", "masa"],
      ["Burrito bowl", "Avocado and beans\nAll the greens", "$14", "nourish"],
      ["Fruit cooler", "Blended to order\nPick your color", "$6", "squeeze"],
    ],
    closing: "We park at the market from eleven until we sell out.", action: "See where we are",
  },
  facet: {
    industry: "Jewelry store", kicker: "The gift edit", headline: "Small boxes, big days",
    intro: "Pieces to wear for years, each one ready to wrap.", cover: "Painting of dark red and cream flowers",
    products: [
      ["Pearl Strand", "Hand-knotted on silk", "$280", "facet"],
      ["Gold Bands", "A matching pair", "$680", "promise"],
      ["Leather Watch", "Automatic movement", "$420", "tempo"],
      ["Gold Frames", "Tinted lenses", "$160", "optic"],
    ],
    closing: "Engraving takes two extra days.", action: "Shop the collection",
  },
  drift: {
    industry: "Sleep shop", kicker: "Wind down", headline: "Sleep well tonight",
    intro: "Soft layers and small rituals for the end of the day.", cover: "Purple evening sky over a still lake",
    products: [
      ["Cotton bedding", "Duvet cover and two pillowcases.", "$140", "drift"],
      ["Lavender mist", "A light spray for your pillow.", "$18", "lavender"],
      ["Bedside candle", "Forty hours of low, warm light.", "$24", "wick"],
    ],
    closing: "Try the bedding at home for thirty nights.", action: "Shop bedtime",
  },
  workshop: {
    industry: "Business training", kicker: "Workshops for teams", headline: "Learn it by Friday",
    intro: "Practical days your team can use the next morning.", cover: "People working on laptops around a wooden table",
    products: [
      ["Strategy Day", "One plan your team agrees on", "$450", "compass"],
      ["Public Speaking", "Practice with real feedback", "$180", "forum"],
      ["Better Writing", "Shorter, clearer emails", "$120", "nib"],
      ["Idea Sprint", "From blank page to shortlist", "$220", "spark"],
    ],
    closing: "Prices are per person. Lunch is included.", action: "Reserve a place",
  },
  guide: {
    industry: "Art classes", kicker: "The open studio", headline: "Make a little mess",
    intro: "Friendly teachers, all materials and no experience needed.", cover: "Gallery wall of gilt-framed paintings",
    products: [
      ["Acrylic Basics", "Tuesday evenings", "$65", "guide"],
      ["Ink and Water", "Saturday mornings", "$55", "pigment"],
      ["On the Wheel", "Two hours, one pot", "$70", "clay"],
      ["Family Paint Day", "Ages three and up", "$30", "splatter"],
    ],
    closing: "Aprons are provided. Old shoes are a good idea.", action: "Join a class",
  },
  quasar: {
    industry: "Planetarium", kicker: "Under the dome", headline: "Look up",
    intro: "Three nights of stars, moons and very big questions.", cover: "City lights on Earth seen from space",
    products: [
      ["Deep Space Live", "Friday at seven\nA guided trip through distant nebulae.", "$16", "quasar"],
      ["Moon Night", "Saturday at nine\nTelescopes on the roof, weather permitting.", "$12", "eclipse"],
      ["Chasing the Aurora", "Sunday at five\nA film from the far north.", "$14", "aurora"],
    ],
    closing: "Children under five get in free.", action: "Reserve seats",
  },
  relay: {
    industry: "Courier service", kicker: "Pickup today", headline: "Sent and sorted",
    intro: "Tell us what it is and where it’s going. We’ll do the rest.", cover: "City street at dusk",
    products: [
      ["Same-day van", "Across town\nTracked to the door", "$45", "highway"],
      ["Air parcel", "Up to 10 kg\nTwo to four days", "$120", "wingtip"],
      ["Shelf storage", "One pallet space\nCollect any weekday", "$30 / mo", "relay"],
    ],
    closing: "Book before two for collection today.", action: "Book a pickup",
  },
  canopy: {
    industry: "Home energy", kicker: "Power from the sky", headline: "Make your own power",
    intro: "Straightforward advice and careful installation.", cover: "Sunlight through tall forest trees",
    products: [
      ["Solar panels", "A survey, a design and tidy installation.", "From $6,400", "canopy"],
      ["Wind share", "Buy into a local turbine, month by month.", "$25 / mo", "turbine"],
      ["Home energy check", "A two-hour visit and a written report.", "$150", "gleam"],
    ],
    closing: "We’ll tell you if solar isn’t right for your roof.", action: "Book a survey",
  },
  stride: {
    industry: "Running events", kicker: "Race season", headline: "Find your start line",
    intro: "Three friendly races for first-timers and fast finishers.", cover: "Open road through red desert rock",
    products: [
      ["Sunrise 5K", "Saturday at seven\nFlat course by the river", "$25", "stride"],
      ["Track relay", "Sunday at ten\nTeams of four", "$60", "sprint"],
      ["Forest 10K", "Next Saturday\nSoft trails, some hills", "$35", "atlas"],
    ],
    closing: "Every runner gets a medal and a banana.", action: "Enter a race",
  },
  patch: {
    industry: "Garden center", kicker: "Ready to plant", headline: "Get your hands dirty",
    intro: "Good soil, young plants and advice whenever you need it.", cover: "Orange poppies under a blue sky",
    products: [
      ["Potting Mix", "Peat-free · 20 liters", "$14", "patch"],
      ["Seedling Tray", "Six young tomatoes", "$9", "seedbed"],
      ["Aloe Starter", "Pot included", "$12", "aloe"],
      ["Cactus Kit", "Grit, pot and plant", "$16", "cactus"],
    ],
    closing: "Bring a photo of your garden and we’ll help you choose.", action: "Shop the garden",
  },
  console: {
    industry: "Game store", kicker: "New on the shelf", headline: "One more round",
    intro: "Gear and games for tonight, or for the whole winter.", cover: "Neon signs glowing in a dark alley",
    products: [
      ["Wireless Pad", "30-hour battery", "$65", "console"],
      ["Game Headset", "Soft over-ear cups", "$90", "hifi"],
      ["Chess Set", "Weighted wood pieces", "$48", "gambit"],
      ["Desk Setup", "Screen, keys and mouse", "$320", "homebase"],
    ],
    closing: "Trade in your old gear for store credit.", action: "Shop the drop",
  },
  sonata: {
    industry: "Music lessons", kicker: "Learn an instrument", headline: "Play a new tune",
    intro: "One teacher, one student and a song you actually like.", cover: "Silhouettes of performers on a red stage",
    products: [
      ["Piano lesson", "45 minutes. Start with a song you know.", "$45", "sonata"],
      ["Guitar lesson", "45 minutes. Borrow a guitar if you need one.", "$40", "chorus"],
      ["Singing lesson", "30 minutes. Warm up, then sing.", "$35", "airwave"],
    ],
    closing: "Your first lesson is half price.", action: "Find a teacher",
  },
  alpine: {
    industry: "Mountain trips", kicker: "The snow is here", headline: "Up before the sun",
    intro: "Passes, guides and a warm place to come back to.", cover: "Pine forest in winter fog",
    products: [
      ["Day lift pass", "All lifts and runs, from first chair to last.", "$68", "alpine"],
      ["Glacier walk", "Four hours with a guide. Boots and poles included.", "$95", "snowfall"],
      ["Lake cabin", "Sleeps four, ten minutes from the lifts.", "$180 / night", "moraine"],
    ],
    closing: "Check the snow report before you travel.", action: "Plan your trip",
  },
  octopus: {
    industry: "Aquarium", kicker: "Under the surface", headline: "Meet the locals",
    intro: "Get closer to the sea without getting your feet wet.", cover: "Large blue wave at sunset",
    products: [
      ["Octopus hour", "A keeper talk at the big tank.", "$18", "octopus"],
      ["Turtle breakfast", "Help at the morning feed.", "$22", "depth"],
      ["Reef dive", "For certified divers, with a guide.", "$140", "reef"],
    ],
    closing: "Every ticket helps care for the animals.", action: "Get tickets",
  },
  gazette: {
    industry: "News subscriptions", kicker: "Independent since day one", headline: "Read all about it",
    intro: "Good reporting, delivered the way you like it.", cover: "City skyline with the sun between towers",
    products: [
      ["The Morning Paper", "Every day before breakfast, in print or on your phone.", "$4 / week", "nib"],
      ["The Weekend Read", "Long stories, essays and one very good crossword.", "$9 / month", "thesis"],
      ["The Listening Edition", "The top stories, read aloud by the people who wrote them.", "$6 / month", "airwave"],
    ],
    closing: "Cancel any time, online, in a minute.", action: "Subscribe",
  },
  counsel: {
    industry: "Legal services", kicker: "Plain-spoken advice", headline: "Good advice, clearly put",
    intro: "Fixed fees for the paperwork that matters.", cover: "Statue of Justice holding scales",
    products: [
      ["Buying a home", "Contracts, searches and closing, handled for you.", "$900", "latch"],
      ["Writing a will", "Two meetings and a signed, stored document.", "$350", "nib"],
      ["Starting a business", "Registration, agreements and a first-year checklist.", "$600", "compass"],
    ],
    closing: "The first fifteen-minute call is free.", action: "Arrange a call",
  },
  steep: {
    industry: "Tea shop", kicker: "Loose-leaf teas", headline: "Put the kettle on",
    intro: "Three new blends, packed by hand this week.", cover: "Rolling green hills",
    products: [
      ["Breakfast Blend", "Strong and malty. Good with milk.", "$12", "steep"],
      ["Lavender Evening", "Soft, floral and caffeine-free.", "$14", "lavender"],
      ["Orange Peel", "Bright, with a little spice.", "$11", "clementine"],
    ],
    closing: "Every order comes with a sample of something new.", action: "Shop the teas",
  },
  doorstep: {
    industry: "Home cleaning", kicker: "Your home, looked after", headline: "Come home to clean",
    intro: "The same friendly team every time.", cover: "Modern house lit up at dusk",
    products: [
      ["Living Rooms", "Floors, dust and glass", "$60", "doorstep"],
      ["Bedrooms", "Fresh sheets included", "$45", "drift"],
      ["Sofa Clean", "Lifted, washed and dried", "$85", "velvet"],
      ["Moving Out", "Top to bottom, one day", "$220", "hush"],
    ],
    closing: "We bring everything, including the vacuum.", action: "Book a clean",
  },
  wreath: {
    industry: "Holiday market", kicker: "Open until the 24th", headline: "Gifts for everyone",
    intro: "Handmade gifts, warm drinks and plenty of lights.", cover: "Snow-covered mountains",
    products: [
      ["Pine wreath", "Fresh greenery and red berries.", "$55", "wreath"],
      ["Spiced candle", "Orange, clove and cedar.", "$22", "wick"],
      ["Box of chocolates", "Sixteen pieces, made this week.", "$28", "cocoa"],
    ],
    closing: "Wrapping is free at the front desk.", action: "Visit the market",
  },
  balance: {
    industry: "Yoga studio", kicker: "This week’s classes", headline: "Make some space",
    intro: "Slow mornings, small groups and mats for everyone.", cover: "Wooden dock on a lake at sunset",
    products: [
      ["Sunrise flow", "Weekdays at seven\nAn easy start for all levels.", "$18", "balance"],
      ["Beach class", "Saturdays at eight\nBring a towel and a sweater.", "$22", "shoreline"],
      ["Slow stretch", "Sundays at five\nLong holds and quiet music.", "$16", "pause"],
    ],
    closing: "Your first class is free. Come as you are.", action: "Book a class",
  },
  slice: {
    industry: "Italian kitchen", kicker: "Tonight’s table", headline: "Stay for dinner",
    intro: "Simple food, big plates and plenty of bread.", cover: "Colorful houses on the Italian coast",
    products: [
      ["Margherita", "Tomato, basil and fresh mozzarella.", "$15", "slice"],
      ["Family platter", "Three dishes to share, with salad.", "$48", "supper"],
      ["Berry panna cotta", "Vanilla cream and strawberries.", "$9", "parfait"],
    ],
    closing: "Kitchen open until ten, every night but Monday.", action: "Book a table",
  },
  malt: {
    industry: "Taproom", kicker: "On tap this week", headline: "First round, sorted",
    intro: "Fresh pours, good company and the game on Saturdays.", cover: "Golden grain field at sunset",
    products: [
      ["House lager", "Crisp, light and brewed out back.", "$7", "malt"],
      ["Red by the glass", "A new bottle opened every day.", "$11", "cellar"],
      ["Pizza and a pint", "Any pizza, any pour.", "$18", "slice"],
    ],
    closing: "Please drink responsibly. ID required at the bar.", action: "See the tap list",
  },
  atlas: {
    industry: "Campground", kicker: "Open for the season", headline: "Sleep under the trees",
    intro: "Quiet pitches, hot showers and very dark skies.", cover: "Green northern lights above pine trees",
    products: [
      ["Forest pitch", "Room for two tents\nFire ring and table", "$28 / night", "atlas"],
      ["Lakeside pitch", "Steps from the water\nCanoe rack included", "$34 / night", "moraine"],
      ["The warm hut", "Sleeps two\nStove, beds and lights", "$75 / night", "outpost"],
    ],
    closing: "Dogs are welcome on a lead.", action: "Reserve a pitch",
  },
  nourish: {
    industry: "Meal delivery", kicker: "This week’s boxes", headline: "Dinner is handled",
    intro: "Cooked today, delivered cold and ready in five minutes.", cover: "Market stall full of fresh vegetables",
    products: [
      ["The green box", "Grains, beans and avocado\nFour meals", "$44", "nourish"],
      ["The sushi box", "Salmon and cucumber rolls\nTwo meals", "$36", "umami"],
      ["The weekend box", "French toast and fruit\nTwo breakfasts", "$24", "brunch"],
    ],
    closing: "Skip a week or cancel whenever you like.", action: "Choose your box",
  },
  vinyl: {
    industry: "Record store", kicker: "New in the racks", headline: "Drop the needle",
    intro: "Three records we haven’t stopped playing.", cover: "Turntable playing a black vinyl record",
    products: [
      ["Acoustic Evenings", "Two guitars and one quiet room.", "$26", "chorus"],
      ["Live at the Park", "The whole set, crowd noise and all.", "$32", "beacon"],
      ["Night Signals", "Late-night beats on purple vinyl.", "$28", "remix"],
    ],
    closing: "Ask us to play anything before you buy it.", action: "Shop new records",
  },
  cocoa: {
    industry: "Chocolate shop", kicker: "Made this morning", headline: "One more bite",
    intro: "Small batches, dark chocolate and real butter.", cover: "Open box of assorted chocolates",
    products: [
      ["Fudge cake", "Three layers, serves ten.", "$46", "ganache"],
      ["Dipped cookies", "A dozen, half in dark chocolate.", "$18", "steep"],
      ["Berry cups", "White chocolate and strawberry.", "$22", "parfait"],
    ],
    closing: "Tell us about allergies before you order.", action: "Order for pickup",
  },
  colosseum: {
    industry: "Heritage tours", kicker: "Walk through history", headline: "Old stones, new stories",
    intro: "Small groups led by people who study these places.", cover: "The Colosseum lit up at dusk",
    products: [
      ["Palace at dawn", "Arrive before the crowds, with tea afterward.", "$58", "marble"],
      ["The mosaic walk", "Two hours of tiles, arches and courtyards.", "$42", "fountain"],
      ["Lake temple", "A morning boat and a guide from the village.", "$64", "pagi"],
    ],
    closing: "Groups are twelve people or fewer.", action: "Choose a tour",
  },
  whiskers: {
    industry: "Pet sitting", kicker: "While you’re away", headline: "They’ll be just fine",
    intro: "Kind sitters, daily photos and plenty of treats.", cover: "Living room with a gray sofa and plants",
    products: [
      ["Cat visit", "30 minutes\nFood, play and a clean tray", "$20", "whiskers"],
      ["Dog walk", "45 minutes\nOne dog or two friends", "$24", "haven"],
      ["Forest day out", "Four hours\nTrails, water and a towel", "$65", "atlas"],
    ],
    closing: "Meet your sitter first. It’s free.", action: "Find a sitter",
  },
  hotline: {
    industry: "Phone and internet", kicker: "Simple monthly plans", headline: "Stay in touch",
    intro: "No contracts, no small print and a person who picks up.", cover: "Busy city crossing with bright signs",
    products: [
      ["Home phone", "Unlimited local calls", "$15 / mo", "hotline"],
      ["Home internet", "Fast enough for everyone", "$45 / mo", "homebase"],
      ["Office plan", "Ten lines and shared Wi-Fi", "$90 / mo", "workshop"],
    ],
    closing: "Keep your number when you switch.", action: "Compare plans",
  },
  iron: {
    industry: "Gym", kicker: "No contract needed", headline: "Pick it up",
    intro: "Good equipment, patient coaches and room to move.", cover: "Runners silhouetted against a blue sky",
    products: [
      ["Day pass", "Weights, machines and showers.", "$15", "iron"],
      ["Track coaching", "One hour, up to four people.", "$30", "sprint"],
      ["Climbing wall", "Shoes and chalk included.", "$22", "boulder"],
    ],
    closing: "New here? Ask for a free walk-through.", action: "Start today",
  },
  rialto: {
    industry: "Boat tours", kicker: "Three ways to float", headline: "See it from the water",
    intro: "Comfortable boats, good stories and a blanket if it’s cold.", cover: "River and the Eiffel Tower at dusk",
    products: [
      ["Canal ride", "Forty minutes under the old bridges.", "$38", "rialto"],
      ["Bay cruise", "Two hours, with drinks on deck.", "$55", "span"],
      ["Sunset islands", "Dinner on board and a slow trip home.", "$90", "lagoon"],
    ],
    closing: "Boats run in light rain. We bring umbrellas.", action: "Pick a boat",
  },
  skein: {
    industry: "Yarn shop", kicker: "Kits for cold days", headline: "Make it by hand",
    intro: "Everything in the box, including the needles.", cover: "Linen clothes on a wooden rail",
    products: [
      ["Wool bundle", "Ten soft colors, enough for a blanket.", "$58", "skein"],
      ["Crochet bear kit", "Yarn, hook, eyes and a clear pattern.", "$32", "teddy"],
      ["Winter garland kit", "Felt leaves, berries and twine.", "$26", "wreath"],
    ],
    closing: "Stuck on a stitch? Drop in on Thursday evenings.", action: "Shop the kits",
  },
  latch: {
    industry: "Real estate", kicker: "Just listed", headline: "Find your front door",
    intro: "Four homes open for viewing this weekend.", cover: "Small model house beside a set of keys",
    products: [
      ["The Garden House", "4 beds · 3 baths", "$845,000", "gleam"],
      ["The Red Cottage", "2 beds · 1 bath", "$290,000", "outpost"],
      ["The City Flat", "1 bed · 1 bath", "$415,000", "facade"],
      ["The Palm Villa", "5 beds · 4 baths", "$1,200,000", "skimmer"],
    ],
    closing: "Viewings are by appointment, all day Saturday.", action: "Arrange a viewing",
  },
  flask: {
    industry: "Science kits", kicker: "For curious kids", headline: "Try it and see",
    intro: "Real experiments with everything in one box.", cover: "Blue and red nebula in deep space",
    products: [
      ["Crystal Kit", "Grow three colors", "$24", "flask"],
      ["Light Kit", "Wire a working bulb", "$29", "spark"],
      ["Moon Kit", "Map tonight’s craters", "$34", "eclipse"],
      ["Color Lab", "Mix, drop and swirl", "$19", "pigment"],
    ],
    closing: "For ages eight and up, with an adult nearby.", action: "Shop the kits",
  },
  syntax: {
    industry: "Coding school", kicker: "Enrolling now", headline: "Build your first app",
    intro: "Evening classes for people who have never written code.", cover: "Desk with a laptop and large monitor",
    products: [
      ["Web basics", "Four weeks\nMake and publish a page", "$240", "syntax"],
      ["Build an app", "Eight weeks\nOne idea, start to finish", "$520", "spectrum"],
      ["Team project", "Six weeks\nWork the way studios do", "$390", "compass"],
    ],
    closing: "Laptops are available to borrow.", action: "See the schedule",
  },
  pasture: {
    industry: "Farm visits", kicker: "Open gate weekends", headline: "Come see the farm",
    intro: "Boots on, phones away and fresh air for everyone.", cover: "Cows in a field at sunset",
    products: [
      ["Pony ride", "Twenty minutes around the paddock, with a helper.", "$18", "stables"],
      ["Field picnic", "A basket for four and the best view on the farm.", "$52", "acre"],
      ["Pick your own", "Fill a bag with whatever is ripe that day.", "$12", "clementine"],
    ],
    closing: "Parking is free. Please leave the gates as you find them.", action: "Plan a visit",
  },
  freestyle: {
    industry: "Swimming pool", kicker: "Summer hours are here", headline: "Jump right in",
    intro: "Warm water, clean lanes and lessons for every age.", cover: "Overwater huts at sunset",
    products: [
      ["Lane swim", "Any weekday before nine.", "$8", "freestyle"],
      ["Family pool day", "Two adults, up to three kids.", "$24", "skimmer"],
      ["Poolside yoga", "An hour on the deck, then a dip.", "$14", "balance"],
    ],
    closing: "Swim caps and goggles are sold at the desk.", action: "Get a pass",
  },
  thesis: {
    industry: "Writing coach", kicker: "One-on-one help", headline: "Say what you mean",
    intro: "Clear feedback from someone who reads every word.", cover: "Long library shelves under warm lights",
    products: [
      ["Essay coaching", "Plan, draft and polish over three sessions.", "$120", "thesis"],
      ["Exam practice", "Timed questions with notes the same day.", "$45", "nib"],
      ["Letter review", "One page, two rounds of edits.", "$30", "margin"],
    ],
    closing: "Send a page and we’ll mark it for free.", action: "Book a session",
  },
  frost: {
    industry: "Ice cream parlor", kicker: "Scooped to order", headline: "Get it before it melts",
    intro: "New flavors every Friday, until the tub is empty.", cover: "Swirls of pink and blue",
    products: [
      ["Two Scoops", "Any flavors, one cone", "$6", "frost"],
      ["Berry Pot", "Yogurt and strawberry", "$7", "parfait"],
      ["Ice Cream Cake", "Chocolate, serves ten", "$44", "torte"],
      ["Fruit Shake", "Thick, cold and real", "$8", "squeeze"],
    ],
    closing: "Open late whenever it’s hot.", action: "See the flavors",
  },
  range: {
    industry: "Travel gear", kicker: "Ready when you are", headline: "Pack light, go far",
    intro: "Three things worth making room for.", cover: "Airplane wing above sunlit clouds",
    products: [
      ["Day backpack", "Fits a laptop, a sweater and lunch.", "$84", "range"],
      ["Round shades", "Green lenses and a hard case.", "$45", "optic"],
      ["Quiet headphones", "Thirty hours between charges.", "$120", "hifi"],
    ],
    closing: "Free returns for sixty days, even after a trip.", action: "Shop travel gear",
  },
  cadence: {
    industry: "Bike tours", kicker: "Ride with us", headline: "Take the long way",
    intro: "Small groups, good bikes and plenty of snack stops.", cover: "Road bike against a dark wall",
    products: [
      ["Autumn road", "A flat ride under the trees\n18 miles", "$45", "russet"],
      ["Bridge and bay", "City views and a ferry home\n12 miles", "$55", "span"],
      ["Forest trail", "Soft paths and one big hill\n10 miles", "$40", "grove"],
    ],
    closing: "Bikes and helmets are included.", action: "Pick a ride",
  },
  reef: {
    industry: "Dive school", kicker: "Classes every weekend", headline: "Take a deep breath",
    intro: "Learn in warm water with a patient instructor.", cover: "Diver beside a wall of yellow fish",
    products: [
      ["Turtle snorkel", "Two hours\nNo experience needed", "$48", "depth"],
      ["First shore dive", "Half a day\nAll gear included", "$95", "shoreline"],
      ["Sunset dive", "For certified divers\nTwo tanks", "$110", "lagoon"],
    ],
    closing: "Ask us about health forms before you book.", action: "See open dates",
  },
  gambit: {
    industry: "Chess club", kicker: "New season, new members", headline: "Your move",
    intro: "Friendly games for beginners and serious players.", cover: "Wooden chess pieces on a board",
    products: [
      ["Coffee and a game", "Drop in any weekday morning.", "$6", "steep"],
      ["Private lesson", "An hour with a coach and notes to keep.", "$40", "nib"],
      ["Saturday social", "Quick games, new partners all day.", "$12", "circle"],
    ],
    closing: "Boards and clocks are here. Just bring yourself.", action: "Join the club",
  },
  fairway: {
    industry: "Golf club", kicker: "Open to visitors", headline: "Nine before dinner",
    intro: "Quiet mornings, long evenings and a good kitchen.", cover: "Golf club and ball on green grass",
    products: [
      ["Morning round", "Eighteen holes before the crowds.", "$62", "pause"],
      ["Nine at sunset", "Any evening after five.", "$34", "acre"],
      ["Clubhouse dinner", "Three courses on the terrace.", "$45", "supper"],
    ],
    closing: "Need clubs? We rent full sets at the desk.", action: "Book a tee time",
  },
  lavender: {
    industry: "Scent shop", kicker: "Picked this summer", headline: "A calmer room",
    intro: "Made in small batches with flowers from the hill.", cover: "Rows of lavender at sunset",
    products: [
      ["Lavender oil", "A few drops go a long way.", "$22", "aura"],
      ["Field candle", "Burns for forty hours.", "$28", "wick"],
      ["Hand wash", "Gentle, with a soft floral scent.", "$16", "still"],
    ],
    closing: "Every order comes with a dried sprig.", action: "Shop the harvest",
  },
  baseline: {
    industry: "Court rentals", kicker: "Book by the hour", headline: "Get on court",
    intro: "Good surfaces, bright lights and a spare ball or two.", cover: "Playing field lit up at night",
    products: [
      ["Clay tennis court", "Rackets to borrow", "$24 / hr", "baseline"],
      ["Basketball court", "Indoors, all year", "$36 / hr", "dunk"],
      ["Beach volleyball", "Net and ball included", "$30 / hr", "volley"],
    ],
    closing: "Cancel free up to a day before.", action: "Reserve a court",
  },
  beam: {
    industry: "Event equipment hire", kicker: "Rent it for a night", headline: "Light up the room",
    intro: "Tested gear, delivered and set up for you.", cover: "Concert crowd facing a bright stage",
    products: [
      ["Film projector", "Screen, cables and a spare bulb included.", "$75 / day", "beam"],
      ["Microphone kit", "Two mics, stands and a small mixer.", "$40 / day", "airwave"],
      ["DJ deck", "Speakers and a set of lights to match.", "$140 / day", "remix"],
    ],
    closing: "We pick everything up the next morning.", action: "Check your date",
  },
  clay: {
    industry: "Ceramics studio", kicker: "Fresh from the kiln", headline: "Made by hand",
    intro: "Four new pieces, each one a little different.", cover: "Hands shaping a pot on a wheel",
    products: [
      ["Dinner Plates", "Set of four, slate blue", "$96", "kiln"],
      ["Morning Mug", "White glaze, wide handle", "$28", "steep"],
      ["Terracotta Pot", "Unglazed, with a drain hole", "$18", "cactus"],
      ["Mint Planter", "Glossy inside and out", "$24", "aloe"],
    ],
    closing: "Wrapped in paper and shipped with care.", action: "Shop the shelf",
  },
  facade: {
    industry: "Architecture studio", kicker: "Now taking projects", headline: "Room to think",
    intro: "Clear drawings, honest budgets and one point of contact.", cover: "Curved blue building against the sky",
    products: [
      ["New homes", "First sketches to finished plans, with two rounds of changes.", "From $9,500", "gleam"],
      ["Small cabins", "A compact plan for a quiet plot.", "From $3,200", "outpost"],
      ["Office refits", "Light, storage and better places to sit.", "From $5,800", "basic"],
    ],
    closing: "The first site visit is on us.", action: "Start a project",
  },
  skyrocket: {
    industry: "New Year’s party", kicker: "One night only", headline: "See you at midnight",
    intro: "Music from nine, fireworks at twelve.", cover: "Fireworks over a dark lake",
    products: [
      ["Main floor", "Entry and one drink", "$45", "beacon"],
      ["Dance show", "Front rows at ten", "$60", "rhythm"],
      ["Late supper", "Dinner, then the party", "$95", "supper"],
    ],
    closing: "Coat check is free. Doors open at eight.", action: "Get tickets",
  },
  pigment: {
    industry: "Print shop", kicker: "Ready in two days", headline: "Put it on paper",
    intro: "Sharp color, thick stock and a real proof first.", cover: "Swirls of red and blue ink in water",
    products: [
      ["Art posters", "Any size up to three feet.", "$32", "swirl"],
      ["Custom notebooks", "Your cover, fifty at a time.", "$240", "nib"],
      ["Photo prints", "Matte or gloss, white border.", "$18", "echo"],
    ],
    closing: "Send your file and we’ll check it for free.", action: "Start an order",
  },
  sakura: {
    industry: "Botanical garden", kicker: "Open every day", headline: "Come and bloom",
    intro: "Seasonal walks, quiet benches and a very good café.", cover: "Pink cherry blossom against a blue sky",
    products: [
      ["Lavender walk", "An evening stroll between the rows.", "$12", "lavender"],
      ["Desert house", "Two hundred cacti, all of them warm.", "$9", "cactus"],
      ["Early birds", "A guided hour before the gates open.", "$20", "plume"],
    ],
    closing: "Members and children under five enter free.", action: "Plan your visit",
  },
  snowfall: {
    industry: "Ski resort", kicker: "The lifts are open", headline: "Fresh snow, go",
    intro: "Wide runs, short lines and somewhere warm to stop.", cover: "Snow-covered mountains and a valley",
    products: [
      ["Day lift pass", "Every run, first lift to last.", "$78", "alpine"],
      ["Cabin night", "Sleeps four, five minutes from the lift.", "$210", "lodge"],
      ["Cocoa and cookies", "A warm stop at the halfway hut.", "$9", "steep"],
    ],
    closing: "Check the snow report before you travel.", action: "Get your pass",
  },
  bonsoir: {
    industry: "Language school", kicker: "New groups this month", headline: "Say hello",
    intro: "Small evening classes with plenty of talking.", cover: "White houses above a blue sea",
    products: [
      ["French", "Ten weeks\nStart with the café order", "$260", "bonsoir"],
      ["Italian", "Ten weeks\nLearn it around the table", "$260", "saluti"],
      ["Indonesian", "Six weeks\nEnough to find your way", "$180", "pagi"],
    ],
    closing: "Not sure of your level? Take the short quiz.", action: "Find your class",
  },
  homebase: {
    industry: "Home office shop", kicker: "A better workday", headline: "Clear your desk",
    intro: "Four small upgrades for the place you work.", cover: "Tidy desk with a laptop and plants",
    products: [
      ["Headphones", "Soft pads, less noise", "$120", "hifi"],
      ["Laptop Bag", "Fits up to 15 inches", "$84", "range"],
      ["Notebook Set", "Ruled pages and a pen", "$26", "nib"],
      ["Desk Plant", "Needs very little water", "$19", "aloe"],
    ],
    closing: "Order by noon and it ships today.", action: "Shop the desk",
  },
  squeeze: {
    industry: "Juice bar", kicker: "Squeezed to order", headline: "Drink your colors",
    intro: "Whole fruit, no syrup and a seat by the window.", cover: "Row of bright smoothies in glass jars",
    products: [
      ["Fresh orange", "Six oranges and nothing else.", "$7", "clementine"],
      ["Berry yogurt pot", "Strawberries, cream and crunch.", "$6", "parfait"],
      ["Banana toast", "Thick toast, blueberries and syrup.", "$11", "brunch"],
    ],
    closing: "Bring your own jar and save a dollar.", action: "See the menu",
  },
  circle: {
    industry: "Summer camp", kicker: "Sign-ups are open", headline: "Best week ever",
    intro: "New friends, muddy shoes and a different plan every day.", cover: "Friends sitting arm in arm",
    products: [
      ["Art week", "Paint, print and make a mess\nAges 5 to 9", "$240", "splatter"],
      ["Climbing week", "Ropes, walls and teamwork\nAges 9 to 13", "$290", "boulder"],
      ["Swim week", "Two lessons a day\nAges 7 to 12", "$260", "freestyle"],
    ],
    closing: "Lunch and snacks are included.", action: "Save a spot",
  },
  forum: {
    industry: "Conference tickets", kicker: "Two days in June", headline: "Meet your people",
    intro: "Short talks, long breaks and no panels.", cover: "Audience in a dark auditorium",
    products: [
      ["Workshop day", "Four hands-on sessions with lunch.", "$180", "compass"],
      ["Founder tables", "Eight seats and one honest topic.", "$90", "workshop"],
      ["Closing party", "Live music and late snacks.", "$45", "encore"],
    ],
    closing: "Prices go up on the first of May.", action: "Get your badge",
  },
  arctic: {
    industry: "Animal adoption", kicker: "A gift that helps", headline: "Adopt a wild one",
    intro: "Choose an animal and help look after its home.", cover: "Polar bear waving on the ice",
    products: [
      ["Sea Turtle", "A photo and a letter", "$25 / year", "depth"],
      ["Zebra", "A photo and a print", "$35 / year", "stripes"],
      ["Flamingo", "A photo and stickers", "$25 / year", "flamingo"],
      ["Kingfisher", "A photo and a badge", "$20 / year", "plume"],
    ],
    closing: "We’ll send updates twice a year.", action: "Choose an animal",
  },
  umami: {
    industry: "Sushi restaurant", kicker: "Tonight at the counter", headline: "Pull up a stool",
    intro: "Small plates, sharp knives and seats for twelve.", cover: "Red lantern on a dark street",
    products: [
      ["Salmon rolls", "Eight pieces with ginger and soy.", "$16", "umami"],
      ["Small plates", "Three dishes picked by the chef.", "$28", "supper"],
      ["Garden bowl", "Rice, avocado and crisp vegetables.", "$14", "nourish"],
    ],
    closing: "Tell us about allergies when you book.", action: "Reserve a seat",
  },
  lounge: {
    industry: "Home staging", kicker: "Ready to list", headline: "Help them picture it",
    intro: "Furniture, art and lighting, set up in one day.", cover: "Green velvet sofa in a bright room",
    products: [
      ["Living room set", "Sofa, chair, lamp and rug.", "$480 / mo", "lounge"],
      ["Bedroom set", "Bed, linens and two side tables.", "$390 / mo", "drift"],
      ["Work corner", "Desk, chair and a few good plants.", "$180 / mo", "homebase"],
    ],
    closing: "Delivery and pickup are included.", action: "Get a quote",
  },
  tempo: {
    industry: "Menswear shop", kicker: "The details", headline: "Built to last",
    intro: "Three small things you’ll use every day.", cover: "Neutral clothes on a wooden rail",
    products: [
      ["Field watch", "Leather strap, two-year warranty.", "$240", "tempo"],
      ["Round frames", "Gold wire and green lenses.", "$95", "optic"],
      ["Fountain pen", "Steel nib, black barrel.", "$68", "margin"],
    ],
    closing: "Free engraving on watches and pens.", action: "Shop the edit",
  },
  boulder: {
    industry: "Climbing gym", kicker: "New routes every week", headline: "Find your grip",
    intro: "Friendly walls for first-timers and regulars.", cover: "Climber on a colorful indoor wall",
    products: [
      ["First climb", "Shoes, chalk and an hour with a coach.", "$28", "circle"],
      ["Training room", "Weights and hangboards, any time.", "$15", "iron"],
      ["Outdoor day", "Real rock with a small group.", "$95", "summit"],
    ],
    closing: "Under sixteen? Bring an adult to sign in.", action: "Book a session",
  },
  highway: {
    industry: "Road trip planner", kicker: "Routes for the weekend", headline: "Just keep driving",
    intro: "Maps, stops and good places to eat, all planned.", cover: "Yellow van on a desert road",
    products: [
      ["The lake loop", "Two days\nCold swims and a cabin", "$120", "moraine"],
      ["Autumn pass", "One day\nTall trees and pie", "$60", "russet"],
      ["Red canyon", "Three days\nBig views, early starts", "$160", "detour"],
    ],
    closing: "Every plan comes with a printed map.", action: "Pick a route",
  },
  stables: {
    industry: "Riding school", kicker: "Lessons for all ages", headline: "Back in the saddle",
    intro: "Calm horses, patient teachers and wide open fields.", cover: "Green hills in soft light",
    products: [
      ["First lesson", "45 minutes in the ring.", "$45", "stables"],
      ["Trail ride", "An hour under the trees.", "$60", "grove"],
      ["Sunset ride", "Small group, slow pace.", "$75", "acre"],
    ],
    closing: "Helmets are provided. Please wear long pants.", action: "Book a ride",
  },
  aurora: {
    industry: "Northern trips", kicker: "September to March", headline: "Chase the light",
    intro: "Warm coats, local guides and very dark skies.", cover: "Green northern lights above pine trees",
    products: [
      ["Red cabin stay", "Two nights with a stove and a big window.", "$340", "outpost"],
      ["Glacier walk", "A half day on the ice with a guide.", "$145", "snowfall"],
      ["Lake at nightfall", "Hot drinks, blankets and a wide horizon.", "$80", "echo"],
    ],
    closing: "The lights come and go, so we can’t promise a show.", action: "See trip dates",
  },
  crossing: {
    industry: "City breaks", kicker: "Two nights away", headline: "Stay out late",
    intro: "Walks, food and a hotel near the station.", cover: "Busy city crossing with bright signs",
    products: [
      ["Lantern lanes", "Late-night noodles and tiny bars.", "$390", "neon"],
      ["River lights", "Evening walks and a boat ride.", "$420", "bonsoir"],
      ["Downtown towers", "Rooftops, museums and jazz.", "$360", "local"],
    ],
    closing: "Prices are per person, hotel included.", action: "Plan a weekend",
  },
  linen: {
    industry: "Laundry service", kicker: "Pickup in your area", headline: "Leave it to us",
    intro: "Bag it tonight and get it back folded.", cover: "Neutral clothes on a wooden rail",
    products: [
      ["Sneakers", "Cleaned by hand", "$18", "market"],
      ["Bed Linens", "Washed and pressed", "$24", "drift"],
      ["Towels", "Soft, folded, warm", "$12", "still"],
      ["Bags", "Spot cleaned, aired", "$20", "range"],
    ],
    closing: "Back at your door within two days.", action: "Schedule a pickup",
  },
  spark: {
    industry: "Electrician", kicker: "Booking this week", headline: "Let there be light",
    intro: "Tidy work, clear prices and a call before we arrive.", cover: "Modern house lit up at night",
    products: [
      ["Light fittings", "Lamps, dimmers and fans.", "From $60", "spark"],
      ["Home check", "A full look at your wiring, with notes.", "$120", "latch"],
      ["Office wiring", "New desks, sockets and data points.", "From $300", "basic"],
    ],
    closing: "Licensed and insured. Ask to see our card.", action: "Book a visit",
  },
  fountain: {
    industry: "Boutique hotel", kicker: "Rooms from May", headline: "Stay a while",
    intro: "A shaded courtyard, quiet rooms and breakfast until noon.", cover: "Mosaic fountain under a carved arch",
    products: [
      ["The quiet room", "A double bed, a writing desk and a garden view.", "$140 / night", "hush"],
      ["The garden suite", "Two rooms, a deep bath and its own terrace.", "$210 / night", "drift"],
      ["The pool villa", "Sleeps four, steps from the water.", "$360 / night", "skimmer"],
    ],
    closing: "Book direct and breakfast is on us.", action: "Check dates",
  },
  vanitas: {
    industry: "Museum tickets", kicker: "On view now", headline: "Look a little closer",
    intro: "Three galleries, one ticket desk and no rush.", cover: "Painting of flowers on a dark background",
    products: [
      ["Painting rooms", "Four centuries of portraits and still life.", "$16", "canvas"],
      ["Ancient worlds", "Stone, bronze and a guided tour at noon.", "$20", "colosseum"],
      ["Pottery wing", "Try the wheel after your visit.", "$24", "clay"],
    ],
    closing: "Under eighteens go free every Sunday.", action: "Get tickets",
  },
  pagi: {
    industry: "Island holidays", kicker: "Slow travel", headline: "Wake up slowly",
    intro: "Early light, warm water and nowhere to be.", cover: "Temple reflected in a calm lake",
    products: [
      ["Water Villa", "Two nights, all meals", "$480", "lagoon"],
      ["Beach Morning", "Mats, fruit and coffee", "$35", "shoreline"],
      ["Forest Falls", "A guided half day", "$55", "cascade"],
      ["Turtle Bay", "Snorkels and a boat", "$70", "depth"],
    ],
    closing: "Airport transfers are included.", action: "Plan your stay",
  },
  seedbed: {
    industry: "Gardening service", kicker: "Spring bookings open", headline: "Get growing",
    intro: "We dig, plant and tidy. You enjoy it.", cover: "Yellow flowers against a blue sky",
    products: [
      ["Spring planting", "Beds cleared, fed and filled.", "From $180", "seedbed"],
      ["Tree care", "Pruning and safe removal.", "From $240", "grove"],
      ["Flower beds", "Lavender, roses and low hedges.", "From $150", "lavender"],
    ],
    closing: "Green waste goes home with us.", action: "Get a quote",
  },
  dunk: {
    industry: "Game tickets", kicker: "This weekend", headline: "Get in the game",
    intro: "Good seats, loud crowds and an easy way home.", cover: "Playing field lit up at night",
    products: [
      ["Basketball night", "Friday at seven\nLower level", "$48", "dunk"],
      ["Saturday soccer", "Kickoff at three\nHome end", "$32", "rally"],
      ["Beach finals", "Sunday from noon\nOpen seating", "$18", "volley"],
    ],
    closing: "Tickets go straight to your phone.", action: "Find seats",
  },
  brunch: {
    industry: "Brunch spot", kicker: "Weekends until three", headline: "Sleep in, eat well",
    intro: "Big plates, good coffee and no reservations.", cover: "Warm café with a lit sign",
    products: [
      ["French toast", "Banana, blueberries and maple syrup.", "$14", "brunch"],
      ["Smoothie flight", "Three small glasses, three flavors.", "$12", "squeeze"],
      ["Berry parfait", "Vanilla yogurt and strawberries.", "$9", "parfait"],
    ],
    closing: "Come early. The toast sells out.", action: "See the menu",
  },
  hush: {
    industry: "Counseling practice", kicker: "New appointments", headline: "A quiet hour",
    intro: "Room to talk, with someone who listens.", cover: "Green hills under a cloudy sky",
    products: [
      ["One to one", "50 minutes, in person or online.", "$110", "hush"],
      ["For couples", "75 minutes with both of you.", "$150", "lounge"],
      ["Small group", "Six people, every other week.", "$40", "circle"],
    ],
    closing: "This is not an emergency service.", action: "Request a time",
  },
  wingtip: {
    industry: "Flight deals", kicker: "Fares found today", headline: "Go on, pack a bag",
    intro: "Return fares with a carry-on included.", cover: "Airplane wing above sunlit clouds",
    products: [
      ["Paris", "Four nights in October\nOne stop", "$420 return", "bonsoir"],
      ["Rome", "Five nights in March\nDirect", "$465 return", "colosseum"],
      ["San Francisco", "Three nights in May\nDirect", "$190 return", "span"],
    ],
    closing: "Fares change quickly and seats are limited.", action: "See all fares",
  },
  shelf: {
    industry: "Library events", kicker: "What’s on this month", headline: "Read, meet, repeat",
    intro: "Good company between the shelves.", cover: "Tall shelves of old books",
    products: [
      ["Story hour", "Songs and picture books, ages two to five.", "Free", "teddy"],
      ["Book club", "One novel, one evening, plenty of opinions.", "$5", "thesis"],
      ["Study room", "Quiet tables for up to six people.", "$8 / hr", "workshop"],
    ],
    closing: "Library members get in first.", action: "Save your place",
  },
  haven: {
    industry: "Vet clinic", kicker: "Checkups this month", headline: "Happy, healthy pets",
    intro: "Gentle hands and time for all your questions.", cover: "Two small dogs running on a path",
    products: [
      ["Dog checkup", "A full exam and a treat.", "$65", "haven"],
      ["Cat checkup", "A calm room and a full exam.", "$60", "whiskers"],
      ["Farm call", "We come to you, large animals welcome.", "$140", "stables"],
    ],
    closing: "Emergency? Please call us right away.", action: "Book a checkup",
  },
};

// These themes' own covers show one of the products, so the header uses another photo.
const coverPhotos: Partial<Record<ProductTheme, keyof typeof themeSamples>> = {
  sprout: "seedbed", nook: "lounge", stack: "supper", fret: "chorus", harvest: "pantry",
  fetch: "atlas", chapter: "shelf", tide: "shoreline", rally: "floodlight",
  confetti: "jubilee", smile: "doorstep", aloft: "cumulus", garage: "highway", girder: "facade",
  cellar: "acre", masa: "beacon", facet: "vanitas", drift: "echo", guide: "canvas", quasar: "meridian", relay: "local",
  canopy: "grove", stride: "detour", patch: "petal", console: "neon", sonata: "marquee", alpine: "mist", octopus: "squall",
  steep: "ridge", doorstep: "gleam", wreath: "snowfall",
  balance: "dusk", slice: "saluti", malt: "acre", atlas: "aurora", nourish: "pantry", whiskers: "doorstep", hotline: "crossing",
  iron: "stride", rialto: "bonsoir", skein: "linen", flask: "quasar", syntax: "homebase", freestyle: "lagoon",
  thesis: "folio", frost: "swirl",
  range: "wingtip", baseline: "floodlight", beam: "encore", bonsoir: "postcard",
  umami: "neon", lounge: "velvet", tempo: "linen", stables: "ridge", spark: "gleam", seedbed: "petal", dunk: "floodlight",
  brunch: "brew", hush: "pause", haven: "fetch",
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
    photos: [...(cover ? [photo(coverPhotos[theme] ?? theme, 0, cover)] : []), ...products.map(([name, , , key], i) => photo(key, i + 1, name))],
  };
}
