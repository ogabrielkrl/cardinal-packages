// Run with: node --test tests
import { test } from "node:test";
import assert from "node:assert/strict";
import { rateTable, quote, bundlePrice, bundleSaving, mixMath } from "../js/pricing.js";
import { BUNDLES } from "../js/data.js";
import { recommend } from "../js/quiz.js";

test("monthly rate table matches the PDF exactly", () => {
  const rows = rateTable("now").map((r) => [r.rates.essential, r.rates.pro, r.rates.premium]);
  assert.deepEqual(rows, [
    [50, 85, 140],
    [45, 76, 126],
    [42, 72, 119],
    [40, 68, 112],
  ]);
});

test("PDF worked examples", () => {
  assert.equal(mixMath({ premium: 4 }), 504);
  assert.equal(mixMath({ essential: 4 }), 180);
  assert.equal(mixMath({ essential: 6, pro: 2 }), 396);
  assert.equal(mixMath({ pro: 8, premium: 4 }), 992);
});

test("ready-made bundles keep their PDF price", () => {
  const prices = Object.fromEntries(BUNDLES.map((b) => [b.id, bundlePrice(b, "now")]));
  assert.deepEqual(prices, { starter: 180, growth: 395, premium4: 499, procontent: 699 });
  const saves = Object.fromEntries(BUNDLES.map((b) => [b.id, bundleSaving(b, "now")]));
  assert.deepEqual(saves, { starter: 0, growth: 1, premium4: 5, procontent: 5 });
});

test("builder uses the bundle price when the mix is a bundle", () => {
  const q = quote({ mode: "monthly", mix: { essential: 6, pro: 2 } });
  assert.equal(q.bundle, "growth");
  assert.equal(q.videos, 395);
  assert.deepEqual(q.total, [395, 395]);
});

test("one-off videos have no volume discount and a 50% deposit", () => {
  const q = quote({ mode: "oneoff", mix: { pro: 5 } });
  assert.equal(q.pct, 0);
  assert.deepEqual(q.total, [425, 425]);
  assert.deepEqual(q.deposit, [213, 213]);
});

test("add-ons", () => {
  const q = quote({
    mode: "monthly",
    mix: { essential: 4 },
    addons: { rush: true, captions: true, posting: true, covers: 2, extraRevisions: 1, filmingVisits: 1 },
  });
  // 180 videos + 63 rush + 40 captions + 20 posting + 20 covers + 15 revision + 60..100 filming
  assert.deepEqual(q.total, [398, 438]);
});

test("paying 3 months upfront takes 5% off", () => {
  const q = quote({ mode: "monthly", mix: { essential: 4 }, addons: { upfront: true } });
  assert.deepEqual(q.upfront.total, [513, 513]);
  assert.deepEqual(q.upfront.saving, [27, 27]);
});

test("later price stages", () => {
  const r = rateTable("after5")[0].rates;
  assert.deepEqual(r, { essential: 60, pro: 90, premium: 160 });
  // Bundles keep the same discount ratio
  const growth = BUNDLES.find((b) => b.id === "growth");
  assert.ok(bundlePrice(growth, "after5") <= mixMath(growth.mix, "after5"));
});

test("empty order costs nothing", () => {
  assert.deepEqual(quote({ mode: "monthly", mix: {} }).total, [0, 0]);
});

test("quiz recommends sensible packages", () => {
  assert.equal(recommend({ freq: "one", style: "pro", wide: "no", budget: "b1" }).mode, "oneoff");
  assert.equal(recommend({ freq: "few", style: "essential", wide: "no", budget: "b1" }).bundle, "starter");
  assert.equal(recommend({ freq: "some", style: "essential", wide: "no", budget: "b2" }).bundle, "growth");
  // Pro style for ~6 videos: Growth is mostly Essential, so a custom Pro mix wins
  assert.deepEqual(recommend({ freq: "some", style: "pro", wide: "no", budget: "b2" }).mix, { pro: 6 });
  // Premium taste on a small budget steps down a tier instead of going way over
  assert.deepEqual(recommend({ freq: "few", style: "premium", wide: "no", budget: "b1" }).mix, { pro: 3 });
  assert.equal(recommend({ freq: "lots", style: "pro", wide: "no", budget: "b3" }).bundle, "procontent");
  const wide = recommend({ freq: "few", style: "premium", wide: "yes", budget: "b3" });
  assert.ok((wide.mix.premium || 0) > 0);
});
