/**
 * The UI's words in English (the keys) and Bangla. An app overrides any of them through `<KanaProvider strings>`:
 * `{ bn: { "Show my location": "আমার অবস্থান" } }`, or `{ en: { … } }` to reword the English.
 */
export const BN_STRINGS: Record<string, string> = {
  N: "উ",
  E: "পূ",
  S: "দ",
  W: "প",
  "Compass — tap to face north; drag it, use two fingers or Shift + scroll to turn the map": "কম্পাস — উত্তরমুখী করতে ট্যাপ করুন; মানচিত্র ঘোরাতে টেনে নিন, দুই আঙুল বা Shift + স্ক্রল ব্যবহার করুন",
  "North is up": "উত্তর উপরে",
  "Turn the map to face north": "মানচিত্র উত্তরমুখী করুন",
  "Show my location": "আমার অবস্থান দেখান",
  "Follow me": "আমাকে অনুসরণ করুন",
  "Turn the map with my phone": "ফোনের সাথে মানচিত্র ঘোরান",
  "Centre on me": "আমাকে মাঝখানে আনুন",
  "Location is blocked — tap to try again": "অবস্থান বন্ধ করা আছে — আবার চেষ্টা করতে ট্যাপ করুন",
  "Your location isn't available here": "এখানে আপনার অবস্থান পাওয়া যাচ্ছে না",
  "Show where you are on the map?": "মানচিত্রে আপনি কোথায় আছেন দেখাবে?",
  "Your location stays on this device — for the blue dot and to centre the map on you. It isn't sent or saved.": "আপনার অবস্থান এই ডিভাইসেই থাকে — নীল বিন্দু ও মানচিত্র আপনার দিকে আনার জন্য। এটি পাঠানো বা সংরক্ষণ করা হয় না।",
  "Allow location": "অবস্থান চালু করুন",
  "Not now": "এখন না",
  "Location is blocked": "অবস্থান বন্ধ করা আছে",
  "Your browser or phone said no. Allow location for this site (the lock or settings icon by the address, or the app's permissions on the phone), then try again.":
    "আপনার ব্রাউজার বা ফোন অনুমতি দেয়নি। এই সাইটের জন্য অবস্থান চালু করুন (ঠিকানার পাশে তালা বা সেটিংস আইকন, বা ফোনে অ্যাপের অনুমতি), তারপর আবার চেষ্টা করুন।",
  "Try again": "আবার চেষ্টা করুন",
  "Browsers share your location only over HTTPS (or on localhost).": "ব্রাউজার শুধু HTTPS-এ (বা localhost-এ) অবস্থান জানায়।",
  "You're outside Bangladesh": "আপনি বাংলাদেশের বাইরে আছেন",
  "This map covers Bangladesh only.": "এই মানচিত্র শুধু বাংলাদেশ দেখায়।",
  Close: "বন্ধ করুন",
  "Search an address or place": "ঠিকানা বা জায়গা খুঁজুন",
  "Places that match": "মিলে যাওয়া জায়গা",
  "Searching when you stop typing — or press Enter": "লেখা থামালে খোঁজা হবে — বা Enter চাপুন",
  "Nothing found": "কিছু পাওয়া যায়নি",
  Clear: "মুছুন",
  unverified: "যাচাই হয়নি",
  "Too many requests — try again in {s} s.": "অনেক বেশি অনুরোধ — {s} সেকেন্ড পরে আবার চেষ্টা করুন।",
  "Too many requests — try again in a minute.": "অনেক বেশি অনুরোধ — এক মিনিট পরে আবার চেষ্টা করুন।",
  "Can't reach the map service — check your connection.": "মানচিত্র সেবায় পৌঁছানো যাচ্ছে না — সংযোগ দেখুন।",
  "Sign in to search the map.": "মানচিত্রে খুঁজতে সাইন ইন করুন।",
  // kinds
  place: "জায়গা",
  poi: "স্থান",
  road: "রাস্তা",
  building: "ভবন",
  admin: "প্রশাসনিক এলাকা",
  address: "ঠিকানা",
  area: "এলাকা",
  landuse: "ভূমি",
  leisure: "বিনোদন",
  // directions
  Car: "গাড়ি",
  Motorbike: "মোটরসাইকেল",
  Bicycle: "সাইকেল",
  Walk: "হাঁটা",
  "Travel mode": "যাতায়াতের ধরন",
  "Choose a starting point": "শুরুর জায়গা বাছুন",
  "Choose a destination": "গন্তব্য বাছুন",
  "Add a stop": "থামার জায়গা যোগ করুন",
  "Pick on the map": "মানচিত্রে বাছুন",
  "My location": "আমার অবস্থান",
  "Remove this stop": "এই থামা সরান",
  "Swap start and destination": "শুরু ও গন্তব্য বদলান",
  "Click the map to set this point": "এই জায়গা ঠিক করতে মানচিত্রে ক্লিক করুন",
  "Couldn't get your location (permission, or no GPS).": "আপনার অবস্থান পাওয়া যায়নি (অনুমতি নেই, বা GPS নেই)।",
  "Routing covers Bangladesh only — a point is outside it.": "পথ শুধু বাংলাদেশের ভেতরে — একটি জায়গা বাইরে।",
  "Choose a start and a destination — search, pick on the map, or use your location.": "শুরু ও গন্তব্য বাছুন — খুঁজুন, মানচিত্রে বাছুন, বা আপনার অবস্থান ব্যবহার করুন।",
  "Finding the route…": "পথ খোঁজা হচ্ছে…",
  Routes: "পথ",
  Steps: "ধাপ",
  "Fastest route": "দ্রুততম পথ",
  Alternative: "বিকল্প",
  Directions: "দিকনির্দেশ",
  "Map": "মানচিত্র",
};

/** The built-in strings by language (English = the keys themselves). */
export const DEFAULT_STRINGS: Record<"en" | "bn", Record<string, string>> = { en: {}, bn: BN_STRINGS };

/** A translator: the text in the language, with `{name}` placeholders filled in. */
export type Translate = (text: string, vars?: Record<string, string | number>) => string;

/** Makes a translator for a language with the app's overrides. */
export function makeTranslate(lang: "en" | "bn", overrides?: Partial<Record<"en" | "bn", Record<string, string>>>): Translate {
  const table = { ...DEFAULT_STRINGS[lang], ...overrides?.[lang] };
  return (text, vars) => {
    let s = table[text] ?? text;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}
