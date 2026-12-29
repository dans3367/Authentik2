// Store the readable type in companies.business_type. The same value is used
// for newsletter suggestions, so custom types remain valid.
export const businessGroups = [
  {
    name: "Dining & food", bookings: true,
    types: [
      "Restaurant", "Café", "Coffee shop", "Bistro", "Bar", "Pub", "Brewery", "Winery",
      "Cocktail lounge", "Tea room", "Diner", "Pizzeria", "Steakhouse", "Sushi bar",
      "Fine dining", "Buffet", "Waffle shop", "Food truck", "Catering", "Private chef",
      "Bakery", "Donut shop", "Cookie shop", "Ice cream shop", "Juice bar",
    ],
  },
  {
    name: "Automotive & repair", bookings: false,
    types: [
      "Tire shop", "Auto repair shop", "Auto body shop", "Oil change service", "Auto detailing",
      "Car wash", "Auto glass repair", "Car dealership", "Motorcycle repair", "Bicycle repair",
      "Boat repair", "Vehicle inspection", "Transmission shop", "Brake shop", "RV repair",
    ],
  },
  {
    name: "Beauty & personal care", bookings: false,
    types: [
      "Barber shop", "Hair salon", "Beauty salon", "Nail salon", "Eyebrow threading",
      "Lash studio", "Waxing salon", "Skin care clinic", "Makeup artist", "Tattoo studio",
      "Piercing studio", "Day spa", "Medical spa", "Massage therapist", "Tanning salon",
    ],
  },
  {
    name: "Health & wellness", bookings: false,
    types: [
      "Doctor’s office", "Health clinic", "Dentist", "Orthodontist", "Optometrist", "Pharmacy",
      "Chiropractor", "Physical therapist", "Occupational therapist", "Speech therapist",
      "Psychologist", "Counselor", "Nutritionist", "Acupuncturist", "Dermatologist", "Pediatrician",
      "Hearing clinic", "Home health care", "Diagnostic lab", "Hospital", "Health coach",
    ],
  },
  {
    name: "Travel & accommodation", bookings: true,
    types: [
      "Hotel", "Motel", "Hostel", "Resort", "Bed & breakfast", "Vacation rental", "Guest house",
      "Campground", "RV park", "Travel agency", "Tour operator", "Fishing charter", "Cruise line",
      "Shuttle service", "Limousine service", "Taxi service", "Airport transfer",
    ],
  },
  {
    name: "Events, venues & entertainment", bookings: true,
    types: [
      "Event venue", "Wedding venue", "Banquet hall", "Conference center", "Party planner",
      "Wedding planner", "DJ", "Live band", "Nightclub", "Cinema", "Theater", "Museum", "Zoo",
      "Amusement park", "Escape room", "Bowling alley", "Karaoke lounge", "Indoor playground",
      "Photography studio", "Photographer", "Videographer", "Recording studio", "Photo booth",
    ],
  },
  {
    name: "Sports, fitness & classes", bookings: true,
    types: [
      "Gym", "Fitness studio", "Yoga studio", "Pilates studio", "Dance studio", "Martial arts school",
      "Boxing gym", "Sports club", "Tennis court", "Pickleball court", "Golf course", "Swimming pool",
      "Climbing gym", "Ski school", "Surf school", "Cooking school", "Art workshop", "Summer camp",
    ],
  },
  {
    name: "Rentals & shared spaces", bookings: true,
    types: [
      "Car rental", "Truck rental", "Bike rental", "Boat rental", "RV rental", "Equipment rental",
      "Party rental", "Storage facility", "Parking garage", "Coworking space", "Meeting room",
    ],
  },
  {
    name: "Home services & trades", bookings: false,
    types: [
      "Plumber", "Electrician", "HVAC service", "General contractor", "Carpenter", "Painter",
      "Roofing contractor", "Landscaping", "Lawn care", "Tree service", "Cleaning service",
      "Carpet cleaning", "Window cleaning", "Pest control", "Locksmith", "Handyman", "Pool service",
      "Appliance repair", "Solar installer", "Moving company", "Home inspector", "Interior designer",
    ],
  },
  {
    name: "Professional & financial services", bookings: false,
    types: [
      "Law firm", "Notary", "Accountant", "Bookkeeper", "Tax preparation", "Financial advisor",
      "Bank", "Credit union", "Insurance agency", "Mortgage broker", "Real estate agency",
      "Property management", "Consultant", "Marketing agency", "Design studio", "Architect",
      "Staffing agency", "IT services", "Software company", "Web developer", "Translation service",
    ],
  },
  {
    name: "Education & coaching", bookings: false,
    types: [
      "Tutor", "Music teacher", "Driving school", "Language school", "School", "College",
      "Child care", "Preschool", "Career coach", "Life coach", "Personal trainer", "Sports coach",
    ],
  },
  {
    name: "Pet care", bookings: false,
    types: ["Veterinarian", "Pet groomer", "Dog trainer", "Pet store"],
  },
  {
    name: "Pet stays & walks", bookings: true,
    types: ["Pet boarding", "Dog daycare", "Dog walker", "Pet sitter"],
  },
  {
    name: "Retail & specialty shops", bookings: false,
    types: [
      "Florist", "Jewelry shop", "Clothing boutique", "Bridal shop", "Tailor", "Shoe store",
      "Hardware store", "Furniture store", "Computer shop", "Phone repair", "Electronics store",
      "Toy shop", "Bookstore", "Gift shop", "Grocery store", "Farm shop", "Garden center", "Art gallery",
      "Music store", "Optical shop", "Dry cleaner", "Print shop", "Online store",
    ],
  },
  {
    name: "Community & other", bookings: false,
    types: [
      "Nonprofit", "Religious organization", "Community center", "Government office", "Library",
      "Social services", "Agriculture", "Manufacturing", "Wholesale", "Logistics", "Other",
    ],
  },
];

export function normalizeBusinessType(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

const scheduleByType = new Map(businessGroups.flatMap(group =>
  group.types.map(type => [normalizeBusinessType(type), group.bookings] as const)
));

export function usesBookings(businessType?: string | null) {
  const type = normalizeBusinessType(businessType ?? "");
  // Match common custom descriptions like "Italian restaurant" without
  // interpreting "restaurant equipment repair" as a restaurant.
  return scheduleByType.get(type) ??
    /\b(restaurants?|restaurantes?|cafes?|cafeterias?|coffee shops?|bistros?|bars?|pubs?|pizzerias?|hotels?|hoteles|hostels?|resorts?|rentals?|tours?|event venues?|yoga studios?|bed (and )?breakfasts?|airbnb|gyms?|bakeries|bakery)$/.test(type);
}

// "Other" isn't a useful industry for generated content or an unfinished profile.
export function specificBusinessType(value?: string | null) {
  const type = value?.trim();
  return type && type.toLowerCase() !== "other" ? type : null;
}
