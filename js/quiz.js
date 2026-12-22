// "Which package fits me?" Picks the best ready-made bundle or a custom mix.
import { TIERS, BUNDLES } from "./data.js";
import { quote, countOf } from "./pricing.js";

export const QUESTIONS = [
  { id: "freq", options: ["one", "few", "some", "lots"] },
  { id: "style", options: ["essential", "pro", "premium"] },
  { id: "wide", options: ["no", "yes"] },
  { id: "budget", options: ["b1", "b2", "b3", "b4"] },
];

const WANT_COUNT = { few: 3, some: 6, lots: 12 };
const BUDGET_MAX = { b1: 200, b2: 450, b3: 750, b4: Infinity };

function mainTier(mix) {
  // The tier with the most videos; on a tie, the higher one.
  let best = TIERS[0];
  for (const t of TIERS) if ((mix[t] || 0) >= (mix[best] || 0)) best = t;
  return best;
}

export function recommend(answers, stage) {
  const style = answers.style || "pro";
  const wide = answers.wide === "yes";

  if (answers.freq === "one") {
    const tier = wide ? "premium" : style;
    const mix = { [tier]: 1 };
    return { mode: "oneoff", mix, bundle: null, price: quote({ mode: "oneoff", mix }, stage).total[0], reasons: wide ? ["one", "wide"] : ["one", "style"] };
  }

  const want = WANT_COUNT[answers.freq] || 6;
  const max = BUDGET_MAX[answers.budget] ?? Infinity;
  const candidates = [
    ...BUNDLES.map((b) => ({ mix: b.mix, bundle: b })),
    ...TIERS.map((t) => ({ mix: { [t]: want }, bundle: null })),
  ];

  let best = null;
  for (const c of candidates) {
    const price = quote({ mode: "monthly", mix: c.mix }, stage).total[0];
    const n = countOf(c.mix);
    const dist = Math.abs(TIERS.indexOf(mainTier(c.mix)) - TIERS.indexOf(style));
    let score = -8 * Math.abs(n - want) - 30 * dist;
    if (price > max) score -= 0.2 * (price - max);
    if (c.bundle) score += 10 + (c.bundle.featured ? 6 : 0);
    if (wide && !(c.mix.premium > 0)) score -= 100;
    if (!best || score > best.score) best = { ...c, price, score };
  }

  const reasons = ["count"];
  if (mainTier(best.mix) === style) reasons.push("style");
  else reasons.push("budgetTier");
  if (wide) reasons.push("wide");
  if (best.price <= max) reasons.push("budget");
  if (best.bundle) reasons.push("bundle");

  return { mode: "monthly", mix: best.mix, bundle: best.bundle ? best.bundle.id : null, price: best.price, reasons };
}
