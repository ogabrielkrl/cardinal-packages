// Hidden sales coach. Opened by tapping the logo 5 times, or with #coach.
// Hidden, not secret: this file is public like the rest of the site.
import { TIERS, SPECS, RANGES, VOLUME, BUNDLES, STAGE_IDS, STAGES, CURRENT_STAGE } from "./data.js";
import { basePrices, bundlePrice, rate, rateTable } from "./pricing.js";

const TABS = ["pitch", "flash", "objections", "script", "stage"];
const DAY = 86400000;
const GAPS = [0, DAY, 3 * DAY, 7 * DAY]; // when a card comes back, by box

const cs = { tab: "pitch", flip: false, cardId: null, obj: 0, objOrder: null, reveal: false };

// ---------- Flashcards built from the price data, so they follow price changes ----------
function deck(c) {
  const { t, money, tierName, mixText, state } = c;
  const base = basePrices(state.stage);
  const cards = [];
  const add = (id, key, qv, av) => {
    const [q, a] = t(`coach.flash.${key}`);
    const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));
    cards.push({ id, q: fill(q, qv), a: fill(a, av) });
  };
  for (const tier of TIERS) {
    const name = tierName(tier);
    const [min, max] = RANGES[tier];
    add(`price-${tier}`, "tierPrice", { tier: name }, { price: money(base[tier]), min: money(min), max: money(max) });
    add(`len-${tier}`, "tierLength", { tier: name }, { n: SPECS[tier].seconds });
    add(`rev-${tier}`, "tierRevisions", { tier: name }, { n: SPECS[tier].revisions });
    add(`days-${tier}`, "tierTurnaround", { tier: name }, { n: SPECS[tier].days });
    add(`hook-${tier}`, "tierHook", { tier: name }, { line: t(`tiers.taglines.${tier}`) + " " + t(`coach.pitches.${tier}.points`)[0] + "." });
  }
  for (const b of BUNDLES) {
    add(`bundle-${b.id}`, "bundle", { bundle: t(`packages.names.${b.id}`) }, { mix: mixText(b.mix), price: money(bundlePrice(b, state.stage)) });
  }
  for (const v of VOLUME.filter((x) => x.pct > 0)) {
    const range = v.max === Infinity ? `${v.min}+` : `${v.min}–${v.max}`;
    const rates = TIERS.map((x) => `${tierName(x)} ${money(rate(base[x], v.pct))}`).join(" · ");
    add(`vol-${v.min}`, "discount", { range }, { pct: `${v.pct}% → ${rates}` });
  }
  for (const k of ["rush", "private", "upfront", "rollover", "deposit"]) add(k, k);
  return cards;
}

function progress(c) {
  return c.store.get("flash", {}) || {};
}

function nextCard(c, cards, skipId) {
  const p = progress(c);
  const now = Date.now();
  const due = cards.filter((x) => (p[x.id]?.due ?? 0) <= now);
  if (!due.length) return null;
  const pool = due.length > 1 ? due.filter((x) => x.id !== skipId) : due;
  const low = Math.min(...pool.map((x) => p[x.id]?.box ?? 0));
  const lowest = pool.filter((x) => (p[x.id]?.box ?? 0) === low);
  return lowest[Math.floor(Math.random() * lowest.length)];
}

// ---------- Views ----------
function pitchCards(c) {
  const { t, esc, money, mixText, state } = c;
  const base = basePrices(state.stage);
  const card = (id, title, sub) => {
    const p = t(`coach.pitches.${id}`);
    const b = BUNDLES.find((x) => x.id === id);
    const vars = b
      ? (() => {
          const tier = TIERS.find((x) => b.mix[x]);
          const r = rateTable(state.stage).find((v) => {
            const n = Object.values(b.mix).reduce((s, x) => s + x, 0);
            return n >= v.min && n <= v.max;
          });
          return { price: money(bundlePrice(b, state.stage)), rate: money(r.rates[tier]), base: money(base[tier]) };
        })()
      : {};
    const fill = (s) => s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    return `<article class="card pitch">
      <span class="name">${esc(title)}</span>
      <span class="hint">${esc(sub)}</span>
      <h3>${esc(t("coach.whoFor"))}</h3><p class="who-for">${esc(p.who)}</p>
      <h3>${esc(t("coach.sayThis"))}</h3><p class="say">${esc(fill(p.say))}</p>
      <h3>${esc(t("coach.points"))}</h3><ol>${p.points.map((x) => `<li>${esc(fill(x))}</li>`).join("")}</ol>
      <h3>${esc(t("coach.upsell"))}</h3><p class="up">${esc(fill(p.upsell))}</p>
    </article>`;
  };
  const tiers = TIERS.map((x) => card(x, c.tierName(x), `${money(base[x])} ${t("ui.perVideo")}`)).join("");
  const bundles = BUNDLES.map((b) => card(b.id, t(`packages.names.${b.id}`), `${mixText(b.mix)} · ${money(bundlePrice(b, state.stage))}${t("ui.perMonth")}`)).join("");
  return `<p class="section-sub">${esc(t("coach.pitchIntro"))}</p><div class="pitch-grid">${tiers}${bundles}</div>`;
}

function flashView(c) {
  const { t, esc } = c;
  const cards = deck(c);
  const p = progress(c);
  const known = cards.filter((x) => (p[x.id]?.box ?? 0) >= 1).length;
  if (!cs.cardId || !cards.some((x) => x.id === cs.cardId)) cs.cardId = nextCard(c, cards)?.id ?? null;
  const card = cards.find((x) => x.id === cs.cardId);
  const bar = `<div class="progress" aria-hidden="true"><i style="width:${Math.round((known / cards.length) * 100)}%"></i></div>
    <p class="hint">${esc(t("coach.progress", { known, total: cards.length }))}</p>`;
  if (!card)
    return `<div class="flash-wrap"><p class="section-sub">${esc(t("coach.flashIntro"))}</p>${bar}
      <div class="panel"><p class="volume-msg good">${esc(t("coach.allDone"))}</p></div>
      <button class="btn ghost" type="button" data-action="flashReset">${esc(t("coach.resetProgress"))}</button></div>`;
  return `<div class="flash-wrap">
    <p class="section-sub">${esc(t("coach.flashIntro"))}</p>
    ${bar}
    <button class="flash${cs.flip ? " flipped" : ""}" type="button" data-action="flashFlip" data-fid="flash" aria-label="${esc(cs.flip ? card.a : card.q)}">
      <span class="flash-inner">
        <span class="flash-face front" aria-hidden="${cs.flip}"><span><small>?</small>${esc(card.q)}</span></span>
        <span class="flash-face back" aria-hidden="${!cs.flip}"><span><small>✓</small>${esc(card.a)}</span></span>
      </span>
    </button>
    ${
      cs.flip
        ? `<div class="flash-actions">
            <button class="btn" type="button" data-action="flashAgain" data-fid="f-again">${esc(t("coach.again"))}</button>
            <button class="btn primary" type="button" data-action="flashGot" data-fid="f-got">${c.icon("check")}${esc(t("coach.gotIt"))}</button>
          </div>`
        : `<button class="btn primary block" type="button" data-action="flashFlip" data-fid="f-flip">${esc(t("coach.flip"))}</button>`
    }
    <button class="btn ghost small" type="button" data-action="flashReset">${esc(t("coach.resetProgress"))}</button>
  </div>`;
}

function objectionsView(c) {
  const { t, esc, money, state } = c;
  const list = t("coach.objections");
  if (!cs.objOrder || cs.objOrder.length !== list.length) cs.objOrder = list.map((_, i) => i);
  const [q, a] = list[cs.objOrder[cs.obj % list.length]];
  const starter = BUNDLES.find((b) => b.id === "starter");
  const fill = (s) => s.replace("{starter}", money(bundlePrice(starter, state.stage)));
  return `<div class="obj">
    <p class="section-sub">${esc(t("coach.objIntro"))}</p>
    <p class="hint">${(cs.obj % list.length) + 1} / ${list.length}</p>
    <div class="bubble">“${esc(q)}”</div>
    ${cs.reveal ? `<div class="answer">${esc(fill(a))}</div>` : `<button class="btn primary block" type="button" data-action="objReveal" data-fid="o-reveal">${esc(t("coach.reveal"))}</button>`}
    <div class="flash-actions">
      <button class="btn" type="button" data-action="objShuffle" data-fid="o-shuffle">${c.icon("shuffle")}${esc(t("coach.shuffle"))}</button>
      <button class="btn${cs.reveal ? " primary" : ""}" type="button" data-action="objNext" data-fid="o-next">${esc(t("coach.next"))} ${c.icon("chev")}</button>
    </div>
  </div>`;
}

function scriptView(c) {
  const { t, esc } = c;
  const steps = t("coach.script")
    .map(
      ([title, body], i) =>
        `<details class="tile" data-fid="script-${i}" ${i === 0 ? "open" : ""}><summary><span class="row-icon"><b style="font:600 16px var(--font-head)">${i + 1}</b></span><span>${esc(title)}</span><svg class="chev" aria-hidden="true"><use href="#i-chev"/></svg></summary><p>${esc(body)}</p></details>`
    )
    .join("");
  return `<p class="section-sub">${esc(t("coach.scriptIntro"))}</p><div class="steps">${steps}</div>`;
}

function stageView(c) {
  const { t, esc, money, state } = c;
  const opts = STAGE_IDS.map((s) => {
    const p = STAGES[s];
    return `<button class="stage-opt" type="button" data-action="stagePick" data-v="${s}" data-fid="st-${s}" aria-pressed="${state.stage === s}">
      <span><b>${esc(t(`stages.${s}`))}</b><small>${esc(t(`coach.stageRules.${s}`))}</small></span>
      <span class="p">${TIERS.map((x) => money(p[x])).join(" / ")}</span>
    </button>`;
  }).join("");
  return `<p class="section-sub">${esc(t("coach.stageIntro"))}</p>
    <p class="hint" style="margin-bottom:12px">${esc(t("coach.stageReal", { stage: t(`stages.${CURRENT_STAGE}`) }))}</p>
    <h2 class="section-title" style="margin-top:0">${esc(t("coach.stageWhen"))}</h2>
    <div class="stage-list">${opts}</div>`;
}

export function coachPage(c) {
  const { t, esc, icon } = c;
  const body =
    cs.tab === "flash" ? flashView(c)
    : cs.tab === "objections" ? objectionsView(c)
    : cs.tab === "script" ? scriptView(c)
    : cs.tab === "stage" ? stageView(c)
    : pitchCards(c);
  return `
  <div class="page-head">
    <h1>${esc(t("coach.title"))}</h1>
    <p>${esc(t("coach.sub"))}</p>
    <p class="coach-note" style="margin-top:8px">${icon("lock")}${esc(t("coach.hiddenNote"))}
      <button class="btn ghost small" type="button" data-action="coachLeave">${esc(t("coach.exit"))}</button></p>
  </div>
  <div class="subtabs" role="group" aria-label="${esc(t("coach.title"))}">
    ${TABS.map((x) => `<button type="button" data-action="coachTab" data-v="${x}" data-fid="ct-${x}" aria-pressed="${cs.tab === x}">${esc(t(`coach.tabs.${x}`))}</button>`).join("")}
  </div>
  ${body}`;
}

export function coachAction(name, el, c) {
  const cards = () => deck(c);
  const mark = (good) => {
    const p = progress(c);
    const cur = p[cs.cardId] || { box: 0 };
    const box = good ? Math.min(3, cur.box + 1) : 0;
    p[cs.cardId] = { box, due: good ? Date.now() + GAPS[box] : 0 };
    c.store.set("flash", p);
    const prev = cs.cardId;
    cs.flip = false;
    cs.cardId = nextCard(c, cards(), prev)?.id ?? null;
  };
  switch (name) {
    case "coachTab": cs.tab = el.dataset.v; cs.flip = false; break;
    case "coachLeave": c.leave(); return;
    case "flashFlip": cs.flip = !cs.flip; break;
    case "flashGot": mark(true); break;
    case "flashAgain": mark(false); break;
    case "flashReset": c.store.set("flash", {}); cs.cardId = null; cs.flip = false; break;
    case "objReveal": cs.reveal = true; break;
    case "objNext": cs.obj += 1; cs.reveal = false; break;
    case "objShuffle":
      cs.objOrder = cs.objOrder.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      cs.obj = 0; cs.reveal = false; break;
    case "stagePick": c.setStage(el.dataset.v); return;
    default: return;
  }
  c.render();
}
