// Price math. No screen code here, so it can be tested with `node --test tests`.
import { TIERS, STAGES, VOLUME, ADDONS, RULES, BUNDLES, CURRENT_STAGE } from "./data.js";

export function basePrices(stage = CURRENT_STAGE) {
  return STAGES[stage] || STAGES[CURRENT_STAGE];
}

export function volumeStep(count) {
  return VOLUME.find((v) => count >= v.min && count <= v.max) || VOLUME[0];
}

// Discounted per-video rate, rounded down like the PDF table.
export function rate(base, pct) {
  return Math.floor((base * (100 - pct)) / 100);
}

export function rateTable(stage = CURRENT_STAGE) {
  const base = basePrices(stage);
  return VOLUME.map((v) => ({
    ...v,
    rates: Object.fromEntries(TIERS.map((t) => [t, rate(base[t], v.pct)])),
  }));
}

export function countOf(mix) {
  return TIERS.reduce((n, t) => n + (mix[t] || 0), 0);
}

function sameMix(a, b) {
  return TIERS.every((t) => (a[t] || 0) === (b[t] || 0));
}

// What the builder math gives for a monthly mix, before add-ons.
export function mixMath(mix, stage = CURRENT_STAGE) {
  const base = basePrices(stage);
  const pct = volumeStep(countOf(mix)).pct;
  return TIERS.reduce((sum, t) => sum + (mix[t] || 0) * rate(base[t], pct), 0);
}

// Bundle price at a stage: the PDF price at "now", the same discount ratio later.
export function bundlePrice(bundle, stage = CURRENT_STAGE) {
  if (stage === "now") return bundle.price;
  const ratio = bundle.price / mixMath(bundle.mix, "now");
  return Math.round(mixMath(bundle.mix, stage) * ratio);
}

export function bundleSaving(bundle, stage = CURRENT_STAGE) {
  return mixMath(bundle.mix, stage) - bundlePrice(bundle, stage);
}

export function matchBundle(mix) {
  return BUNDLES.find((b) => sameMix(b.mix, mix)) || null;
}

export const EMPTY_ADDONS = {
  rush: false, // every video in the order
  captions: false, // word-by-word captions on every video
  posting: false, // posting for them on every video
  private: false, // keep out of the portfolio
  covers: 0,
  extraRevisions: 0,
  filmingVisits: 0,
  upfront: false, // monthly only: pay 3 months upfront
};

/**
 * Full quote.
 * @param {{mode:"monthly"|"oneoff", mix:{essential?:number,pro?:number,premium?:number}, addons?:object}} order
 * @returns totals as [min, max] because filming on location is a range.
 */
export function quote(order, stage = CURRENT_STAGE) {
  const mode = order.mode === "oneoff" ? "oneoff" : "monthly";
  const mix = order.mix || {};
  const a = { ...EMPTY_ADDONS, ...(order.addons || {}) };
  const base = basePrices(stage);
  const count = countOf(mix);
  const pct = mode === "monthly" ? volumeStep(count).pct : 0;

  const lines = TIERS.filter((t) => (mix[t] || 0) > 0).map((t) => {
    const r = rate(base[t], pct);
    return { tier: t, qty: mix[t], base: base[t], rate: r, subtotal: r * mix[t] };
  });
  const math = lines.reduce((s, l) => s + l.subtotal, 0);
  const listPrice = TIERS.reduce((s, t) => s + (mix[t] || 0) * base[t], 0);

  const bundle = mode === "monthly" ? matchBundle(mix) : null;
  const videos = bundle ? bundlePrice(bundle, stage) : math;

  const extras = [];
  const add = (id, amount, qty) => {
    if (amount[1] > 0) extras.push({ id, min: amount[0], max: amount[1], qty });
  };
  const one = (n) => [n, n];
  if (a.rush) add("rush", one(Math.round((videos * ADDONS.rushPct) / 100)));
  if (a.private) add("private", one(Math.round((videos * ADDONS.privatePct) / 100)));
  if (a.captions) add("captions", one(count * ADDONS.captions), count);
  if (a.posting) add("posting", one(count * ADDONS.posting), count);
  if (a.covers > 0) add("covers", one(a.covers * ADDONS.cover), a.covers);
  if (a.extraRevisions > 0) add("extraRevisions", one(a.extraRevisions * ADDONS.extraRevision), a.extraRevisions);
  if (a.filmingVisits > 0)
    add("filming", [a.filmingVisits * ADDONS.filming[0], a.filmingVisits * ADDONS.filming[1]], a.filmingVisits);

  const total = [
    videos + extras.reduce((s, e) => s + e.min, 0),
    videos + extras.reduce((s, e) => s + e.max, 0),
  ];

  let upfront = null;
  if (mode === "monthly" && a.upfront && count > 0) {
    const months = RULES.commitMonths;
    const keep = (100 - RULES.upfrontPct) / 100;
    upfront = {
      months,
      total: total.map((t) => Math.round(t * months * keep)),
      saving: total.map((t) => t * months - Math.round(t * months * keep)),
    };
  }

  const deposit =
    mode === "oneoff" ? total.map((t) => Math.round((t * RULES.oneOffDepositPct) / 100)) : null;

  return {
    mode,
    count,
    pct,
    lines,
    listPrice,
    math,
    bundle: bundle ? bundle.id : null,
    bundleSaving: bundle ? math - videos : 0,
    videos,
    extras,
    total,
    upfront,
    deposit,
    savedVsList: listPrice - videos,
  };
}
