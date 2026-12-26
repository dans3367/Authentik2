import { Gift, Megaphone, MessageCircle, ShoppingBag, Sparkles, Tags } from "lucide-react";

type Example = [name: string, hint: string, prompt: string];
type Ideas = [Example, Example, Example];

// Match specific products before broader categories such as bakeries and retail.
const categories: [pattern: RegExp, newsletter: Ideas | null, promotion: Ideas][] = [
  [/\b(tires?|tyres?|llantas?|neumaticos?|llantera)\b/, null, [
    ["New tire quote", "Compare a set of four", "Promote a set of four replacement tires. Invite drivers to reply with their tire size and driving needs for a personalized quote."],
    ["Rotation & balance", "Two tire services in one visit", "Promote tire rotation and wheel balancing in one appointment. Highlight the convenience of a single visit and ask drivers to reply with a preferred day."],
    ["Road trip check", "Tire pressure and tread depth", "Invite drivers planning a road trip to book a tire pressure and tread depth check before they leave. Ask them to reply to schedule a visit."],
  ]],
  [/\b(do(?:ugh)?nuts?|donas?|doneria|donutshop|doughnutshop)\b/, [
    ["Flavor of the week", "Maple pecan donuts", "Introduce our new maple pecan donut with a vanilla glaze and toasted pecans. It’s available through Sunday. Invite readers to stop by for a warm one."],
    ["Behind the glaze", "From dough to display case", "Take readers inside our donut shop at 5 am. Follow a batch of yeast donuts from the first rise to a dip in strawberry glaze. End with the first tray hitting the counter."],
    ["Pick the next filling", "Lemon curd or raspberry jam?", "Ask our regulars to choose next Friday’s filled donut. Describe the tart lemon curd and the raspberry jam, then invite readers to reply with their favorite."],
  ], [
    ["Mix a dozen", "A donut box for the office", "Promote a mixed dozen donuts for team breakfasts. Invite customers to reply with their flavor picks and preferred pickup time."],
    ["Donut pairing", "Coffee and a glazed donut", "Pair a glazed donut with coffee for the morning commute. Invite readers to stop by for both on the way to work."],
    ["Birthday box", "Donuts instead of cake", "Show how a box of assorted donuts lets birthday guests choose their own treat. Ask customers to reply with their party size to plan a box."],
  ]],
  [/\b(cookies?|biscuits?|galletas?)\b/, [
    ["Fresh batch", "Brown butter chocolate chip", "Introduce our new brown butter chocolate chip cookies with flaky sea salt. Invite readers to pick up a warm batch on Friday."],
    ["Cookie boxes", "Build a dozen to share", "Show how to mix our oatmeal, double chocolate and lemon cookies in a gift box. Invite readers to reply to reserve a dozen."],
    ["Recipe vote", "Chewy or crisp?", "Ask readers to vote for a chewy or crispy version of our ginger cookie. We’ll bake the winner next weekend."],
  ], [
    ["Cookie sampler", "Mix and match a dozen", "Promote a mixed dozen cookies for customers who want to try several flavors. Ask them to reply with their picks."],
    ["Party tray", "Cookies for a crowd", "Feature a tray of cookies for a team celebration. Invite organizers to send their guest count for help choosing quantities."],
    ["Cookie gifts", "A thank-you box", "Showcase a box of cookies as a thank-you gift. Ask readers to reply for help picking flavors for the recipient."],
  ]],
  [/\b(baker(?:y|ies|s)?|cakes?|pastr(?:y|ies)|patisserie|panaderia|pasteleria|cupcakes?)\b/, [
    ["Weekend bakes", "A new lemon drizzle cake", "Announce Saturday’s lemon drizzle cake with candied citrus. Ask customers to reserve a slice by Friday."],
    ["In the kitchen", "How we frost a cake", "Share a behind-the-scenes look at layering a vanilla cake, chilling the crumb coat and piping the buttercream."],
    ["Tasting day", "Help choose a seasonal bake", "Invite customers to a Saturday tasting of chocolate orange and spiced apple cakes. Ask them to vote for the next seasonal bake."],
  ], [
    ["Morning box", "Pastries for the team", "Promote a breakfast box of assorted pastries for a morning meeting. Invite customers to reply with their headcount."],
    ["Weekend pickup", "Reserve a fresh loaf", "Invite customers to reserve a loaf of bread for weekend brunch. Ask them to reply with their preferred pickup day."],
    ["Celebration cake", "Plan a birthday order", "Promote our bakery’s birthday cakes. Ask readers to send the party date and number of guests to discuss an order."],
  ]],
  [/\b(ice cream|gelato|heladeria|helados?|frozen yogurt)\b/, [
    ["New scoop", "Salted caramel swirl", "Announce our new salted caramel flavor with ribbons of caramel and crunchy praline. Invite readers to try a scoop this weekend."],
    ["Sundae bar", "Three favorite toppings", "Show how to build a sundae with vanilla ice cream, hot fudge, toasted almonds and a cherry."],
    ["Flavor vote", "Mango or peach?", "Invite customers to choose our next sorbet by replying with mango or peach. We’ll scoop the winner on Sunday."],
  ], [
    ["Flavor flight", "Try a trio of scoops", "Promote a tasting trio for ice cream lovers who want to compare flavors. Invite them to choose three scoops at the counter."],
    ["Sundae night", "Build a sundae together", "Invite families to build their own ice cream sundaes. Highlight the fun of choosing toppings and ask them to visit together."],
    ["Take-home treat", "Pints for movie night", "Feature take-home ice cream pints for a movie night. Invite readers to pick up a favorite flavor on the way home."],
  ]],
  [/\b(coffee|cafes?|cafeteria|espresso|roasters?)\b/, [
    ["Seasonal drink", "Honey cinnamon latte", "Introduce our honey cinnamon latte, served hot or iced this month. Invite regulars to try one on their next coffee run."],
    ["Brew guide", "Better coffee at home", "Share three simple tips for brewing coffee at home, covering grind size, fresh water and brew time."],
    ["Coffee tasting", "Try two house roasts", "Invite readers to compare our light and dark roasts at a Saturday morning coffee tasting. Ask them to reply for a seat."],
  ], [
    ["Breakfast pairing", "Coffee and a pastry", "Pair a morning coffee with a pastry for a quick breakfast. Invite commuters to stop in on their way to work."],
    ["Roast sampler", "Compare two coffees", "Promote a pair of coffees for a side-by-side tasting at home. Invite readers to ask us to help choose two contrasting roasts."],
    ["Coffee gift", "Beans for a home brewer", "Feature a bag of coffee as a gift for a home brewer. Invite shoppers to reply with the recipient’s brewing method for a recommendation."],
  ]],
  [/\b(restaurants?|bistro|diner|pizzeria|catering|food truck|restaurante)\b/, [
    ["Weekend special", "A seasonal menu addition", "Introduce our weekend special featuring local tomatoes, fresh basil and roasted garlic. Invite guests to try it this Saturday."],
    ["Meet the chef", "From market to kitchen", "Tell the story of our chef’s morning trip to the farmers market and how ripe tomatoes inspired this week’s special."],
    ["Menu vote", "Bring back a favorite", "Ask guests which dish they miss most from our old menu. We’ll bring back the top pick next Friday."],
  ], [
    ["Lunch combo", "Pair a main and a side", "Promote a main and side pairing for customers on a lunch break. Invite them to ask about today’s menu."],
    ["Dinner for two", "Share a starter and two mains", "Showcase a dinner for two built around a shared starter and two mains. Invite guests to plan their next date night with us."],
    ["Group dining", "Plan a team meal", "Promote our menu for a team meal. Ask organizers to send their group size and preferred date to discuss options."],
  ]],
  [/\b(gym|fitness|yoga|pilates|personal train(?:er|ing)|gimnasio)\b/, [
    ["New class", "A session for beginners", "Introduce our beginner class on Tuesdays at 6 pm. Explain what to bring and invite first-timers to reserve a spot by replying."],
    ["Instructor tips", "Build a steady routine", "Share our instructor’s three ways to make time for exercise, starting with one short session a week."],
    ["Member challenge", "Four weeks of movement", "Invite members to attend two classes each week for a month. Ask them to reply with a goal and bring a friend."],
  ], [
    ["First class", "A session for beginners", "Promote a beginner class for first-time visitors. Invite them to reply for help choosing a session that fits their schedule."],
    ["Class pass", "Make movement a weekly habit", "Feature a multi-class pass for members looking for a regular fitness routine. Invite them to ask about pass options."],
    ["Bring a friend", "Book a class together", "Encourage members to bring a friend to their next class. Invite them to reply to find a session with room for two."],
  ]],
  [/\b(hair|haircare|salon|barber(?:shop)?|peluqueria)\b/, [
    ["New hair care", "A lightweight conditioner", "Introduce our new lightweight conditioner for dry ends. Explain how to use it after shampooing and invite readers to try it."],
    ["Styling tips", "Make a blowout last", "Share three practical ways to keep a blowout looking fresh overnight and the next morning."],
    ["Hair care Q&A", "Ask about your routine", "Invite customers to send questions about their hair care routines for next week’s Q&A. Start with how to choose a conditioner."],
  ], [
    ["Fresh cut", "Book a trim and style", "Promote a haircut and styling appointment for a fresh look. Ask clients to reply with their preferred day."],
    ["Style refresh", "A look for a special event", "Feature salon styling for an upcoming celebration. Invite clients to send their event date to check availability."],
    ["Next appointment", "Keep a favorite cut in shape", "Invite returning clients to book their next trim. Ask them to reply with a time that works for them."],
  ]],
  [/\b(jewell?ery|jewell?ers?|joyeria)\b/, [
    ["New collection", "Everyday silver pieces", "Introduce our hammered silver hoops and matching pendant. Suggest how to wear them together or separately."],
    ["Jewelry care", "Keep silver shining", "Share a short guide to storing sterling silver jewelry and using a polishing cloth between wears."],
    ["Gift finder", "Help choosing a piece", "Invite shoppers to reply with an occasion, budget and favorite metal so we can suggest two jewelry gifts."],
  ], [
    ["Matching pieces", "Pair earrings and a pendant", "Promote earrings and a pendant as a coordinated jewelry set. Invite customers to ask about matching pieces."],
    ["Everyday jewelry", "Find a go-to piece", "Feature jewelry that works with everyday outfits. Invite shoppers to share their favorite metal for a recommendation."],
    ["Anniversary gift", "Choose a personal keepsake", "Promote jewelry as an anniversary gift. Invite readers to reply with their budget and the recipient’s style."],
  ]],
  [/\b(computers?|pc|laptops?|electronics)\b/, [
    ["Laptop picks", "Back-to-school essentials", "Compare a lightweight laptop for taking notes with a larger model for creative projects. Invite students to try both in the shop."],
    ["Desk setup", "Choose a second monitor", "Help customers choose a monitor by explaining screen size, desk space and laptop connections."],
    ["Tech clinic", "Bring your laptop questions", "Invite customers to a Saturday laptop setup clinic. Ask them to reply with their computer model and one question."],
  ], [
    ["Desk upgrade", "Pair a monitor and keyboard", "Promote a monitor and keyboard pairing for a home office. Invite shoppers to send their current computer model to check compatibility."],
    ["Laptop picks", "Find a fit for school", "Feature laptops for students. Ask readers to reply with their course requirements and budget for a recommendation."],
    ["Tech gifts", "Accessories that fit", "Promote electronic accessories as gifts. Ask shoppers to share the recipient’s device model for help finding a match."],
  ]],
  [/\b(hardware store|home improvement|ferreteria)\b/, [
    ["Weekend project", "Build a garden planter", "Introduce a weekend planter project with a shopping list of boards, screws, a drill and outdoor finish."],
    ["Tool guide", "Choose the right drill bit", "Explain how to pick drill bits for wood, metal and masonry. Invite readers to bring their project questions to the hardware counter."],
    ["DIY workshop", "Learn to hang a shelf", "Invite beginners to a Saturday shelf installation demo at our store. Ask readers to reply to save a spot."],
  ], [
    ["Project kit", "Supplies for a new shelf", "Promote hardware and tools for hanging a shelf. Invite customers to bring their wall type and measurements to the counter."],
    ["Tool upgrade", "A drill and matching bits", "Feature a drill with compatible bits for home projects. Ask customers what material they plan to drill into so we can help them choose."],
    ["DIY gift", "Start a first toolbox", "Promote basic hand tools as a housewarming gift. Invite shoppers to visit the hardware counter to put together a starter kit."],
  ]],
  [/\b(design studio|graphic design|design agency|branding)\b/, [
    ["Project reveal", "A fresh visual identity", "Show how our studio refreshed a neighborhood café’s identity with a hand-drawn logo and new packaging."],
    ["Studio process", "From sketch to logo", "Walk readers through our design process from a pencil sketch to a finished logo. Explain why we test it at small sizes."],
    ["Design clinic", "Invite a portfolio question", "Invite readers to send one branding question for our next design clinic. Offer a short tip on choosing a color palette."],
  ], [
    ["Brand review", "Get a fresh look at your logo", "Promote a logo review for small businesses considering a refresh. Invite owners to reply with their design goals."],
    ["Launch package", "Logo and brand colors", "Feature a logo and color palette package for new businesses. Invite founders to share their launch plans for a quote."],
    ["Print design", "Turn a brand into packaging", "Showcase packaging design for a product launch. Ask readers to reply with their product and timeline to discuss a project."],
  ]],
  [/\b(florists?|flowers?|floreria)\b/, [
    ["Seasonal bouquet", "Tulips and sweet peas", "Introduce our weekend bouquet of tulips and sweet peas. Invite readers to reserve a bunch for Saturday pickup."],
    ["Flower care", "Longer-lasting blooms", "Share three ways to keep cut flowers fresh, from trimming stems to changing the water."],
    ["Floral workshop", "Arrange a spring bouquet", "Invite beginners to our Saturday bouquet workshop. Flowers and vases are included. Ask readers to reply for a place."],
  ], [
    ["Seasonal stems", "A florist’s choice bouquet", "Promote a florist’s choice bouquet for customers who want seasonal flowers. Ask them to reply with a color preference to order."],
    ["Table flowers", "Centerpieces for a dinner", "Showcase floral centerpieces for a dinner party. Invite hosts to send their table size and event date for a quote."],
    ["Thank-you blooms", "A bouquet for someone special", "Promote a thank-you bouquet. Ask shoppers to share the recipient’s favorite flowers and budget for a recommendation."],
  ]],
  [/\b(real estate|realtors?|estate agents?|bienes raices)\b/, [
    ["Open house", "A sunny two-bedroom home", "Invite buyers to a Sunday open house for a two-bedroom home with a garden and a sunny kitchen. Ask them to reply for directions."],
    ["Seller tips", "Get ready for photos", "Share a checklist for preparing a home for listing photos, covering natural light, clutter and curb appeal."],
    ["Buyer Q&A", "First-time home buyers", "Invite first-time buyers to send questions about touring properties. Include three things to notice during a showing."],
  ], [
    ["Home tour", "Arrange a private viewing", "Invite buyers to request a private property tour. Ask them to reply with the listing and a preferred viewing time."],
    ["Seller consult", "Plan a home listing", "Promote a listing consultation for homeowners considering a move. Invite them to reply to schedule a conversation."],
    ["Buyer shortlist", "Find homes that fit", "Promote a personalized property search. Ask buyers to send their preferred neighborhood and must-have features to start a shortlist."],
  ]],
];

function generalIdeas(type?: string): Ideas {
  return [
    ["Getting started", type ? `A beginner’s guide to ${type}` : "Welcome new customers", "Write a friendly introduction for first-time customers. Explain what to expect, how to start and what to ask us."],
    ["Expert tips", "Three practical tips from our team", "Share three practical tips our team would give a beginner. Give a concrete example for each and keep the language simple."],
    ["Customer Q&A", type ? `Common questions about ${type}` : "Invite readers to weigh in", "Answer one common question customers ask us and invite them to send in a question for next month’s newsletter."],
  ];
}

function examples(businessType: string | null | undefined, promotion: boolean) {
  const type = businessType?.trim().replace(/\s+/g, " ");
  const normalized = type?.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "") ?? "";
  const category = categories.find(([pattern, newsletter]) => (promotion || newsletter) && pattern.test(normalized));
  const ideas = promotion ? category?.[2] ?? generalPromotions(type) : category?.[1] ?? generalIdeas(type);
  const icons = promotion ? [Tags, ShoppingBag, Gift] : [Megaphone, Sparkles, MessageCircle];
  return ideas.map(([name, hint, prompt], index) => ({
    icon: icons[index], name, hint,
    prompt: type ? `Our business type is “${type}”. ${prompt}` : prompt,
  }));
}

function generalPromotions(type?: string): Ideas {
  return [
    ["First-time offer", type ? `${type} for new customers` : "Welcome new customers", "Promote a first visit for new customers. Highlight one benefit of getting started and invite them to ask about their options."],
    ["Custom package", type ? `${type} to fit your budget` : "Put together a custom package", "Invite customers to build a package around their needs. Ask them to reply with their goals for a personalized quote."],
    ["Return visit", type ? `${type} for returning customers` : "Invite customers back", "Encourage returning customers to plan their next visit. Invite them to reply for a recommendation based on what they enjoyed last time."],
  ];
}

export function businessExamples(businessType?: string | null) {
  return examples(businessType, false);
}

export function promotionExamples(businessType?: string | null) {
  return examples(businessType, true);
}
