// Site content. Prices and ages are placeholders until confirmed by the club.

export type Programme = {
  slug: string;
  title: string;
  line: string;
  ages: string;
  photo: string;
  product: ProductId;
  learn: string[];
  sessionKind?: string;
  comingSoon?: boolean; // shown but not bookable yet
};

export type ProductId = "sail" | "paddle" | "discover" | "dragon" | "rental";

export type Product = {
  id: ProductId;
  name: string;
  description: string;
  sessions?: number; // number of entries in a pack
  monthly?: boolean;
  perRental?: boolean;
  oncePerChild?: boolean;
  priceShp: number; // RM
  pricePublic: number; // RM
  validityMonths?: number;
};

export const PRODUCTS: Record<ProductId, Product> = {
  sail: { id: "sail", name: "Sailing pack", description: "10 sessions of dinghy sailing. Keelboat launching July 2027.", sessions: 10, priceShp: 450, pricePublic: 600, validityMonths: 3 },
  paddle: { id: "paddle", name: "Paddle sports pack", description: "10 sessions. Kayak or stand up paddle (SUP).", sessions: 10, priceShp: 350, pricePublic: 480, validityMonths: 3 },
  discover: { id: "discover", name: "Discover sailing", description: "1 dinghy sailing taster. One time only.", sessions: 1, oncePerChild: true, priceShp: 60, pricePublic: 80 },
  dragon: { id: "dragon", name: "Dragon boat", description: "Training with PIPC. Monthly fee.", monthly: true, priceShp: 80, pricePublic: 120 },
  rental: { id: "rental", name: "Rental", description: "Kayak or SUP, pay per rental.", perRental: true, priceShp: 30, pricePublic: 40 },
};

export const PROGRAMMES: Programme[] = [
  { slug: "dinghy", title: "Dinghy sailing", product: "sail", photo: "sailcoach", ages: "Ages 7+", sessionKind: "Dinghy sailing",
    line: "Small boats, one or two sailors. Where every sailor starts.",
    learn: ["Rigging and launching", "Steering, tacking and gybing", "Capsize recovery", "Reading the wind", "Racing basics"] },
  { slug: "discover", title: "Discover sailing", product: "discover", photo: "gdyni", ages: "Ages 7+", sessionKind: "Dinghy sailing",
    line: "A single dinghy sailing taster for first-timers. No pack, no commitment.",
    learn: ["Meet the boat and the coach", "Your first time at the helm", "Feel how the wind drives the sail", "Back on shore with a plan for what's next"] },
  { slug: "kayak", title: "Kayak", product: "paddle", photo: "kelor", ages: "Ages 7+", sessionKind: "Kayak",
    line: "Sit-on-top kayaks in sheltered water. Stable, social, easy to start.",
    learn: ["Forward and reverse strokes", "Turning and edging", "Getting back on after a fall", "Group paddling", "Water safety"] },
  { slug: "sup", title: "Stand up paddle (SUP)", product: "paddle", photo: "sup", ages: "Ages 7+", sessionKind: "Stand up paddle (SUP)",
    line: "Balance, paddle technique and safety on the board.",
    learn: ["Standing up and balance", "Paddle grip and stroke", "Turning the board", "Falling safely", "Reading conditions"] },
  { slug: "keelboat", title: "Keelboat sailing", product: "sail", photo: "j24race", ages: "Ages 13+", sessionKind: "Keelboat sailing", comingSoon: true,
    line: "Bigger boats sailed as a crew, with a keel for stability.",
    learn: ["Crew roles and teamwork", "Sail trim on main and jib", "Helming a larger boat", "Mooring and coming alongside", "Safety on board"] },
  { slug: "dragon", title: "Dragon boat", product: "dragon", photo: "sydney", ages: "Ages 13+", sessionKind: "Dragon boat training (PIPC)",
    line: "Team training with PIPC. Power, timing and a drum to keep you together.",
    learn: ["Stroke technique and timing", "Crew fitness", "Starts and race pieces", "Racing as a team"] },
  { slug: "rental", title: "Rental", product: "rental", photo: "rack", ages: "Ages 16+ or with an adult",
    line: "Already know the basics? Take out a kayak or SUP on your own.",
    learn: ["Kayak or SUP", "Buoyancy aid included", "Stay inside the marked area", "Pay online or at the front desk"] },
];

export const GALLERY = [
  { title: "Dinghy fleet", caption: "Junior sailors out together.", photo: "adler" },
  { title: "Discover sailing", caption: "First time at the helm.", photo: "gdyni" },
  { title: "Keelboat racing", caption: "Crews of four on bigger boats.", photo: "j24race" },
  { title: "Paddle sports", caption: "Exploring the coast by kayak.", photo: "kelor" },
  { title: "Dragon boat", caption: "Training with PIPC.", photo: "darling" },
  { title: "Single-handed dinghy", caption: "Fast boats for older sailors.", photo: "laser" },
  { title: "SUP at sunset", caption: "Calm water, last light.", photo: "sup" },
  { title: "Paddle sports day", caption: "Kayaks and boards for the whole group.", photo: "funchal" },
  { title: "Racing start", caption: "Mini competitions and regattas.", photo: "loctudy" },
];

export const FACILITIES = [
  ["Fleet", "Dinghies, keelboats, kayaks, SUP boards and the dragon boat."],
  ["Showers / toilets", "Changing rooms with showers."],
  ["Restaurant", "Food and drinks on site."],
  ["Safety boats / equipment", "Rescue boats on the water and buoyancy aids for every session."],
  ["Medic bay", "First aid room for anything on the water or ashore."],
  ["Retail space", "Kit and club merchandise."],
] as const;

export const EVENTS = [
  ["CSR", "Community and partner days on the water."],
  ["Mini competition", "Friendly in-club races for juniors."],
  ["Regatta", "The club regatta, with entries opening here."],
] as const;

export const BOOKING_STEPS = [
  ["Parent account", "SHP family or public, with a profile for each child."],
  ["Waiver", "Ignite Waiver, consent and medical, before the first booking."],
  ["Buy a pack", "Sailing, paddle sports, Discover sailing, dragon boat or rental."],
  ["Book", "Pick a child, an activity and a date. Booking closes 24h before."],
  ["Attend", "One entry used. Cancel 24h+ ahead and it comes back."],
] as const;

// Free-licence stock photos from Wikimedia Commons. Replace with the club's own before launch.
export const PHOTO_CREDITS: Record<string, { title: string; author: string; licence: string; url: string }> = {
  sailcoach: { title: "SailCoach Malta IMG 6401", author: "Vishnu saravanan22", licence: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:SailCoach_Malta_IMG_6401.jpg" },
  sydney: { title: "Dragon boat in Sydney", author: "Albertktau", licence: "CC BY 3.0", url: "https://commons.wikimedia.org/wiki/File:Dragon_boat_in_Sydney.JPG" },
  gdyni: { title: "2014 Żaglówki szkółki żeglarskej w Gdyni 02", author: "Jacek Halicki", licence: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:2014_%C5%BBagl%C3%B3wki_szk%C3%B3%C5%82ki_%C5%BCeglarskej_w_Gdyni_02.jpg" },
  laser: { title: "Laser dinghy pilot", author: "Andy Fogg", licence: "CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:Laser_dinghy_pilot.jpg" },
  darling: { title: "Darling Harbour dragon boat", author: "Saberwyn", licence: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Darling_Harbour_dragon_boat.jpg" },
  kelor: { title: "Kayaking around Kelor Island", author: "Phetoy6", licence: "CC0", url: "https://commons.wikimedia.org/wiki/File:Kayaking_around_Kelor_Island.jpg" },
  adler: { title: "2019-04-05 - Sailing in Adler - Photo 12", author: "Voltmetro", licence: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:2019-04-05_-_Sailing_in_Adler_-_Photo_12.jpg" },
  loctudy: { title: "005- Optimist (Loctudy 2012)", author: "jakez29120", licence: "CC BY-SA 2.0", url: "https://commons.wikimedia.org/wiki/File:005-_Optimist_(Loctudy_2012).jpg" },
  j24race: { title: "J-24 keelboats racing in the Europameisterschaft 2007", author: "Jmulrich", licence: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:J-24_keelboats_racing_in_the_Europameisterschaft_2007_TKO4378.jpg" },
  sup: { title: "Paddleboarding at Trincomalee", author: "Aditya Siva", licence: "CC0", url: "https://commons.wikimedia.org/wiki/File:Paddleboarding_at_Trincomalee_(Unsplash).jpg" },
  rack: { title: "SAT 20250915 p 02", author: "Salgo60", licence: "CC0", url: "https://commons.wikimedia.org/wiki/File:SAT_20250915_p_02.jpg" },
  funchal: { title: "Grupo de caiaques no porto do Funchal", author: "Tony Hisgett", licence: "CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:Grupo_de_caiaques_no_porto_do_Funchal_(53659185593).jpg" },
};

export const rm = (n: number) => `RM ${n.toLocaleString("en-MY")}`;

export function priceLabel(p: Product) {
  if (p.monthly) return `${rm(p.priceShp)}/month`;
  if (p.perRental) return `${rm(p.priceShp)} per rental`;
  return rm(p.priceShp);
}

export function productMeta(p: Product) {
  if (p.monthly) return "Monthly";
  if (p.perRental) return "Per rental";
  if ((p.sessions ?? 0) > 1) return `${p.sessions} sessions · valid ${p.validityMonths} months`;
  return "1 session";
}
