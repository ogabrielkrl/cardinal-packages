// Every price and rule on the site comes from this file.
// To change a price, change it here (and run `node --test tests`).
// Source: "Video Editing Packages, price list v1" (PDF).

export const VERSION = "1.0.0";

export const TIERS = ["essential", "pro", "premium"];

// Starting price per video at each price stage (PDF section 7).
// CURRENT_STAGE is what clients see. The coach can preview the others on your own device.
export const STAGES = {
  now: { essential: 50, pro: 85, premium: 140 },
  after5: { essential: 60, pro: 90, premium: 160 },
  after10: { essential: 75, pro: 120, premium: 200 },
};
export const STAGE_IDS = ["now", "after5", "after10"];
export const CURRENT_STAGE = "now";

// Price range per video (PDF section 1).
export const RANGES = { essential: [40, 60], pro: [75, 90], premium: [110, 160] };

// What each tier includes. Text for each feature lives in the language files.
export const SPECS = {
  essential: { seconds: 30, revisions: 1, days: "3", formats: ["9:16"] },
  pro: { seconds: 60, revisions: 2, days: "2–3", formats: ["9:16", "cover"] },
  premium: { seconds: 90, revisions: 3, days: "3–5", formats: ["9:16", "1:1", "16:9", "cover"] },
};

// Monthly volume discount, by total videos in the month (PDF section 2).
// Per-video rates are rounded DOWN to the dollar, exactly like the PDF table ($42.50 -> $42).
export const VOLUME = [
  { min: 1, max: 3, pct: 0 },
  { min: 4, max: 7, pct: 10 },
  { min: 8, max: 11, pct: 15 },
  { min: 12, max: Infinity, pct: 20 },
];

// Add-ons (PDF section 3) and package rules (sections 4 and 5).
export const ADDONS = {
  rushPct: 35, // of that video's price
  filming: [60, 100], // per visit, up to 1 h
  extraRevision: 15,
  cover: 10,
  captions: 10, // per video
  posting: 5, // per video
  privatePct: 20, // keep edits out of the portfolio
};

export const RULES = {
  commitMonths: 3,
  upfrontPct: 5, // extra off when paying 3 months upfront
  rolloverMonths: 1,
  oneOffDepositPct: 50,
  rawFootageDays: 30,
};

// Ready-made packages (PDF section 2). `price` is the price at the "now" stage.
// At other stages the bundle keeps the same discount against the builder math.
export const BUNDLES = [
  { id: "starter", mix: { essential: 4 }, price: 180 },
  { id: "growth", mix: { essential: 6, pro: 2 }, price: 395, featured: true },
  { id: "premium4", mix: { premium: 4 }, price: 499 },
  { id: "procontent", mix: { pro: 8, essential: 4 }, price: 699 },
];

// Savings smaller than this aren't shown as "Save $X" (a $1 saving looks odd).
export const MIN_SAVING_SHOWN = 5;
