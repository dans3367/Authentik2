import { Megaphone, MessageCircle, Sparkles } from "lucide-react";

type Example = [name: string, hint: string, prompt: string];
type Ideas = [Example, Example, Example];

// Match specific products before broader categories such as bakeries and retail.
// Each set offers an announcement, a feature and a way to invite a response.
const categories: [RegExp, Ideas][] = [
  [/\b(do(?:ugh)?nuts?|donas?|doneria|donutshop|doughnutshop)\b/, [
    ["Flavor of the week", "Maple pecan donuts", "Introduce our new maple pecan donut with a vanilla glaze and toasted pecans. It’s available through Sunday. Invite readers to stop by for a warm one."],
    ["Behind the glaze", "From dough to display case", "Take readers inside our donut shop at 5 am. Follow a batch of yeast donuts from the first rise to a dip in strawberry glaze. End with the first tray hitting the counter."],
    ["Pick the next filling", "Lemon curd or raspberry jam?", "Ask our regulars to choose next Friday’s filled donut. Describe the tart lemon curd and the raspberry jam, then invite readers to reply with their favorite."],
  ]],
  [/\b(cookies?|biscuits?|galletas?)\b/, [
    ["Fresh batch", "Brown butter chocolate chip", "Introduce our new brown butter chocolate chip cookies with flaky sea salt. Invite readers to pick up a warm batch on Friday."],
    ["Cookie boxes", "Build a dozen to share", "Show how to mix our oatmeal, double chocolate and lemon cookies in a gift box. Invite readers to reply to reserve a dozen."],
    ["Recipe vote", "Chewy or crisp?", "Ask readers to vote for a chewy or crispy version of our ginger cookie. We’ll bake the winner next weekend."],
  ]],
  [/\b(baker(?:y|ies|s)?|cakes?|pastr(?:y|ies)|patisserie|panaderia|pasteleria|cupcakes?)\b/, [
    ["Weekend bakes", "A new lemon drizzle cake", "Announce Saturday’s lemon drizzle cake with candied citrus. Ask customers to reserve a slice by Friday."],
    ["In the kitchen", "How we frost a cake", "Share a behind-the-scenes look at layering a vanilla cake, chilling the crumb coat and piping the buttercream."],
    ["Tasting day", "Help choose a seasonal bake", "Invite customers to a Saturday tasting of chocolate orange and spiced apple cakes. Ask them to vote for the next seasonal bake."],
  ]],
  [/\b(ice cream|gelato|heladeria|helados?|frozen yogurt)\b/, [
    ["New scoop", "Salted caramel swirl", "Announce our new salted caramel flavor with ribbons of caramel and crunchy praline. Invite readers to try a scoop this weekend."],
    ["Sundae bar", "Three favorite toppings", "Show how to build a sundae with vanilla ice cream, hot fudge, toasted almonds and a cherry."],
    ["Flavor vote", "Mango or peach?", "Invite customers to choose our next sorbet by replying with mango or peach. We’ll scoop the winner on Sunday."],
  ]],
  [/\b(coffee|cafes?|cafeteria|espresso|roasters?)\b/, [
    ["Seasonal drink", "Honey cinnamon latte", "Introduce our honey cinnamon latte, served hot or iced this month. Invite regulars to try one on their next coffee run."],
    ["Brew guide", "Better coffee at home", "Share three simple tips for brewing coffee at home, covering grind size, fresh water and brew time."],
    ["Coffee tasting", "Try two house roasts", "Invite readers to compare our light and dark roasts at a Saturday morning coffee tasting. Ask them to reply for a seat."],
  ]],
  [/\b(restaurants?|bistro|diner|pizzeria|catering|food truck|restaurante)\b/, [
    ["Weekend special", "A seasonal menu addition", "Introduce our weekend special featuring local tomatoes, fresh basil and roasted garlic. Invite guests to try it this Saturday."],
    ["Meet the chef", "From market to kitchen", "Tell the story of our chef’s morning trip to the farmers market and how ripe tomatoes inspired this week’s special."],
    ["Menu vote", "Bring back a favorite", "Ask guests which dish they miss most from our old menu. We’ll bring back the top pick next Friday."],
  ]],
  [/\b(gym|fitness|yoga|pilates|personal train(?:er|ing)|gimnasio)\b/, [
    ["New class", "A session for beginners", "Introduce our beginner class on Tuesdays at 6 pm. Explain what to bring and invite first-timers to reserve a spot by replying."],
    ["Instructor tips", "Build a steady routine", "Share our instructor’s three ways to make time for exercise, starting with one short session a week."],
    ["Member challenge", "Four weeks of movement", "Invite members to attend two classes each week for a month. Ask them to reply with a goal and bring a friend."],
  ]],
  [/\b(hair|haircare|salon|barber(?:shop)?|peluqueria)\b/, [
    ["New hair care", "A lightweight conditioner", "Introduce our new lightweight conditioner for dry ends. Explain how to use it after shampooing and invite readers to try it."],
    ["Styling tips", "Make a blowout last", "Share three practical ways to keep a blowout looking fresh overnight and the next morning."],
    ["Hair care Q&A", "Ask about your routine", "Invite customers to send questions about their hair care routines for next week’s Q&A. Start with how to choose a conditioner."],
  ]],
  [/\b(jewell?ery|jewell?ers?|joyeria)\b/, [
    ["New collection", "Everyday silver pieces", "Introduce our hammered silver hoops and matching pendant. Suggest how to wear them together or separately."],
    ["Jewelry care", "Keep silver shining", "Share a short guide to storing sterling silver jewelry and using a polishing cloth between wears."],
    ["Gift finder", "Help choosing a piece", "Invite shoppers to reply with an occasion, budget and favorite metal so we can suggest two jewelry gifts."],
  ]],
  [/\b(computers?|pc|laptops?|electronics)\b/, [
    ["Laptop picks", "Back-to-school essentials", "Compare a lightweight laptop for taking notes with a larger model for creative projects. Invite students to try both in the shop."],
    ["Desk setup", "Choose a second monitor", "Help customers choose a monitor by explaining screen size, desk space and laptop connections."],
    ["Tech clinic", "Bring your laptop questions", "Invite customers to a Saturday laptop setup clinic. Ask them to reply with their computer model and one question."],
  ]],
  [/\b(hardware store|home improvement|ferreteria)\b/, [
    ["Weekend project", "Build a garden planter", "Introduce a weekend planter project with a shopping list of boards, screws, a drill and outdoor finish."],
    ["Tool guide", "Choose the right drill bit", "Explain how to pick drill bits for wood, metal and masonry. Invite readers to bring their project questions to the hardware counter."],
    ["DIY workshop", "Learn to hang a shelf", "Invite beginners to a Saturday shelf installation demo at our store. Ask readers to reply to save a spot."],
  ]],
  [/\b(design studio|graphic design|design agency|branding)\b/, [
    ["Project reveal", "A fresh visual identity", "Show how our studio refreshed a neighborhood café’s identity with a hand-drawn logo and new packaging."],
    ["Studio process", "From sketch to logo", "Walk readers through our design process from a pencil sketch to a finished logo. Explain why we test it at small sizes."],
    ["Design clinic", "Invite a portfolio question", "Invite readers to send one branding question for our next design clinic. Offer a short tip on choosing a color palette."],
  ]],
  [/\b(florists?|flowers?|floreria)\b/, [
    ["Seasonal bouquet", "Tulips and sweet peas", "Introduce our weekend bouquet of tulips and sweet peas. Invite readers to reserve a bunch for Saturday pickup."],
    ["Flower care", "Longer-lasting blooms", "Share three ways to keep cut flowers fresh, from trimming stems to changing the water."],
    ["Floral workshop", "Arrange a spring bouquet", "Invite beginners to our Saturday bouquet workshop. Flowers and vases are included. Ask readers to reply for a place."],
  ]],
  [/\b(real estate|realtors?|estate agents?|bienes raices)\b/, [
    ["Open house", "A sunny two-bedroom home", "Invite buyers to a Sunday open house for a two-bedroom home with a garden and a sunny kitchen. Ask them to reply for directions."],
    ["Seller tips", "Get ready for photos", "Share a checklist for preparing a home for listing photos, covering natural light, clutter and curb appeal."],
    ["Buyer Q&A", "First-time home buyers", "Invite first-time buyers to send questions about touring properties. Include three things to notice during a showing."],
  ]],
];

function generalIdeas(type?: string): Ideas {
  return [
    ["Getting started", type ? `A beginner’s guide to ${type}` : "Welcome new customers", "Write a friendly introduction for first-time customers. Explain what to expect, how to start and what to ask us."],
    ["Expert tips", "Three practical tips from our team", "Share three practical tips our team would give a beginner. Give a concrete example for each and keep the language simple."],
    ["Customer Q&A", type ? `Common questions about ${type}` : "Invite readers to weigh in", "Answer one common question customers ask us and invite them to send in a question for next month’s newsletter."],
  ];
}

export function businessExamples(businessType?: string | null) {
  const type = businessType?.trim().replace(/\s+/g, " ");
  const normalized = type?.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "") ?? "";
  const ideas = categories.find(([pattern]) => pattern.test(normalized))?.[1] ?? generalIdeas(type);
  const icons = [Megaphone, Sparkles, MessageCircle];
  return ideas.map(([name, hint, prompt], index) => ({
    icon: icons[index], name, hint,
    prompt: type ? `Our business type is “${type}”. ${prompt}` : prompt,
  }));
}
