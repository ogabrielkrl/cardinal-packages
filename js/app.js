import { VERSION, TIERS, SPECS, RANGES, VOLUME, BUNDLES, CURRENT_STAGE, MIN_SAVING_SHOWN, STAGE_IDS } from "./data.js";
import { basePrices, volumeStep, rateTable, quote, bundlePrice, bundleSaving, EMPTY_ADDONS, countOf } from "./pricing.js";
import { QUESTIONS, recommend } from "./quiz.js";
import { t, money, moneyRange, setLang, initialLang, LANGS, lang } from "./i18n.js";
import { store } from "./store.js";
import { coachPage, coachAction } from "./coach.js";

// ---------- State ----------
const PAGES = ["tiers", "build", "quiz", "packages", "info"];
const NAV_ICON = { tiers: "tiers", build: "build", quiz: "quiz", packages: "packages", info: "info", coach: "compass" };
const FEATURES = ["length", "cutting", "music", "transitions", "motion", "text", "color", "formats", "revisions", "turnaround"];

const state = {
  page: "tiers",
  tiersView: "cards",
  order: normalizeOrder(store.get("order")),
  quiz: { step: 0, answers: {} },
  coachOpen: store.get("coach", false),
  stage: STAGE_IDS.includes(store.get("stage")) ? store.get("stage") : CURRENT_STAGE,
  newVersion: false,
};

function normalizeOrder(o) {
  const mix = {};
  for (const tier of TIERS) mix[tier] = Math.max(0, Math.min(40, Number(o?.mix?.[tier]) || 0));
  return {
    mode: o?.mode === "oneoff" ? "oneoff" : "monthly",
    mix,
    addons: { ...EMPTY_ADDONS, ...(o && typeof o.addons === "object" ? o.addons : {}) },
  };
}

// ---------- Helpers ----------
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const icon = (id, cls = "icon") => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const tierName = (tier) => t(`tiers.names.${tier}`);
const prices = () => basePrices(state.stage);
const mixChips = (mix) =>
  TIERS.filter((x) => mix[x]).map((x) => `<span class="chip">${mix[x]} × ${esc(tierName(x))}</span>`).join("");
const mixText = (mix) => TIERS.filter((x) => mix[x]).map((x) => `${mix[x]} ${tierName(x)}`).join(" + ");

function dots(tier) {
  const n = TIERS.indexOf(tier) + 1;
  return TIERS.map((_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("");
}

function featureValue(tier, f) {
  const sp = SPECS[tier];
  if (f === "length") return t("ui.seconds", { n: sp.seconds });
  if (f === "formats") return sp.formats.map((x) => t(`tiers.formatNames.${x}`)).join(" + ");
  if (f === "revisions") return t("ui.rounds", { n: sp.revisions });
  if (f === "turnaround") return t("ui.days", { n: sp.days });
  return t(`tiers.detail.${tier}.${f}`);
}

let toastTimer;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

function saveOrder() {
  store.set("order", state.order);
}

// ---------- Pages ----------
function tierCard(tier) {
  const sp = SPECS[tier];
  return `<button class="card" type="button" data-action="tier" data-tier="${tier}" data-fid="tier-${tier}" aria-haspopup="dialog">
    <span class="tier-dots" aria-hidden="true">${dots(tier)}</span>
    <span class="name">${esc(tierName(tier))}</span>
    <span class="tagline">${esc(t(`tiers.taglines.${tier}`))}</span>
    <span class="price"><span class="big">${money(prices()[tier])}</span><span class="unit">${esc(t("ui.perVideo"))}</span></span>
    <span class="chips">
      <span class="chip">${icon("length")}${esc(t("ui.seconds", { n: sp.seconds }))}</span>
      <span class="chip">${icon("turnaround")}${esc(t("ui.days", { n: sp.days }))}</span>
      <span class="chip">${icon("revisions")}${esc(t("ui.rounds", { n: sp.revisions }))}</span>
    </span>
    <span class="more">${esc(t(`tiers.bestFor.${tier}`))} ${icon("chev")}</span>
  </button>`;
}

function compareView() {
  const head = TIERS.map((x) => `<div>${esc(tierName(x))}<small>${money(prices()[x])}</small></div>`).join("");
  const blocks = FEATURES.map((f) => {
    const cells = TIERS.map((x) => {
      const v = featureValue(x, f);
      const none = x === "essential" && f === "motion";
      return `<div class="${none ? "none" : ""}">${esc(v)}</div>`;
    }).join("");
    return `<section class="compare-block"><h3>${icon(f)}${esc(t(`tiers.features.${f}`))}</h3><div class="compare-row">${cells}</div></section>`;
  }).join("");
  return `<div class="compare"><div class="compare-head" aria-hidden="true">${head}</div>${blocks}
    <div class="compare-row">${TIERS.map((x) => `<button class="btn small" type="button" data-action="pick" data-tier="${x}" data-fid="pick-${x}">${esc(tierName(x))} ${icon("chev")}</button>`).join("")}</div></div>`;
}

function pageTiers() {
  return `
  <section class="hero">
    <span class="kicker">${esc(t("hero.kicker"))}</span>
    <h1>${esc(t("hero.title"))}</h1>
    <p>${esc(t("hero.sub"))}</p>
    <div class="actions">
      <a class="btn primary" href="#build" data-fid="hero-build">${icon("build")}${esc(t("hero.ctaBuild"))}</a>
      <a class="btn" href="#quiz" data-fid="hero-quiz">${icon("quiz")}${esc(t("hero.ctaQuiz"))}</a>
    </div>
  </section>
  <div class="bar">
    <div><h2 class="section-title" style="margin:0">${esc(t("tiers.title"))}</h2><p class="section-sub" style="margin:4px 0 0">${esc(t("tiers.sub"))}</p></div>
    <div class="seg" role="group" aria-label="${esc(t("tiers.title"))}">
      <button type="button" data-action="tiersView" data-v="cards" data-fid="tv-cards" aria-pressed="${state.tiersView === "cards"}">${esc(t("tiers.cards"))}</button>
      <button type="button" data-action="tiersView" data-v="compare" data-fid="tv-compare" aria-pressed="${state.tiersView === "compare"}">${esc(t("tiers.compare"))}</button>
    </div>
  </div>
  ${state.tiersView === "cards" ? `<div class="grid3">${TIERS.map(tierCard).join("")}</div>` : compareView()}`;
}

function tierSheet(tier) {
  const [min, max] = RANGES[tier];
  const rows = FEATURES.map(
    (f) => `<div class="row"><span class="row-icon">${icon(f)}</span><b>${esc(t(`tiers.features.${f}`))}</b><span>${esc(featureValue(tier, f))}</span></div>`
  ).join("");
  return `<div class="sheet-inner">
    <div class="sheet-head">
      <div>
        <div class="tier-dots" aria-hidden="true" style="margin-bottom:10px">${dots(tier)}</div>
        <h2 id="sheet-title">${esc(tierName(tier))}</h2>
        <p>${esc(t(`tiers.taglines.${tier}`))}</p>
      </div>
      <button class="icon-btn" type="button" data-action="closeSheet" aria-label="${esc(t("ui.close"))}">${icon("x")}</button>
    </div>
    <div class="price"><span class="big">${money(prices()[tier])}</span><span class="unit">${esc(t("ui.perVideo"))} · ${esc(t("tiers.range", { min: money(min), max: money(max) }))}</span></div>
    <div class="rows">${rows}</div>
    <button class="btn primary block" type="button" data-action="pick" data-tier="${tier}">${esc(t("tiers.pick", { tier: tierName(tier) }))}</button>
  </div>`;
}

function stepper(action, key, value, label, small = false, min = 0) {
  return `<div class="stepper${small ? " small" : ""}">
    <button type="button" data-action="${action}" data-key="${key}" data-d="-1" data-fid="${action}-${key}--" aria-label="${esc(t("build.remove", { tier: label }))}" ${value <= min ? "disabled" : ""}>${icon("minus")}</button>
    <output aria-live="polite" aria-label="${esc(label)}">${value}</output>
    <button type="button" data-action="${action}" data-key="${key}" data-d="1" data-fid="${action}-${key}-+" aria-label="${esc(t("build.add", { tier: label }))}">${icon("plus")}</button>
  </div>`;
}

function volumeBox(count) {
  const step = volumeStep(count);
  const idx = VOLUME.indexOf(step);
  const next = VOLUME[idx + 1];
  let msg;
  let good = false;
  if (count === 0 || step.pct === 0) msg = t("build.discountNone", { n: VOLUME[1].min - count });
  else {
    good = true;
    msg = t("build.discountNow", { pct: step.pct });
    msg += " · " + (next ? t("build.discountNext", { n: next.min - count, pct: next.pct }) : t("build.discountMax"));
  }
  const track = VOLUME.map(
    (v) => `<div class="${count > 0 && v === step ? "on" : ""}">${v.max === Infinity ? `${v.min}+` : `${v.min}–${v.max}`} · ${v.pct ? `-${v.pct}%` : "0%"}</div>`
  ).join("");
  return `<div class="volume"><div class="volume-track" aria-hidden="true">${track}</div><p class="volume-msg ${good ? "good" : ""}" aria-live="polite">${esc(msg)}</p></div>`;
}

function addonRow(key, kind) {
  const a = state.order.addons;
  const label = t(`build.addons.${key}`);
  const hint = t(`build.addons.${key === "filmingVisits" ? "filming" : key}Hint`);
  const name = key === "filmingVisits" ? t("build.addons.filming") : label;
  const control =
    kind === "switch"
      ? `<button class="switch" type="button" role="switch" aria-checked="${!!a[key]}" aria-label="${esc(name)}" data-action="toggle" data-key="${key}" data-fid="sw-${key}"></button>`
      : stepper("count", key, a[key] || 0, name, true);
  return `<div class="addon"><div class="who"><b>${esc(name)}</b><span>${esc(hint)}</span></div>${control}</div>`;
}

function summaryHtml(q) {
  const monthly = q.mode === "monthly";
  if (q.count === 0) return `<div class="panel summary" id="summary"><h2>${esc(t("build.summary"))}</h2><p class="empty">${esc(t("build.empty"))}</p></div>`;
  const lines = q.lines
    .map((l) => `<div><span>${esc(t("build.lineVideos", { qty: l.qty, tier: tierName(l.tier), rate: money(l.rate) }))}</span><span>${money(l.subtotal)}</span></div>`)
    .join("");
  const bName = q.bundle ? t(`packages.names.${q.bundle}`) : "";
  const bundleLine = q.bundle && q.bundleSaving > 0 ? `<div><span>${esc(t("build.lineBundle", { bundle: bName }))}</span><span>${money(q.videos)}</span></div>` : "";
  const extras = q.extras
    .map((e) => `<div><span>${esc(t(`build.lineExtra.${e.id}`, { qty: e.qty }))}</span><span>${moneyRange([e.min, e.max])}</span></div>`)
    .join("");
  const notes = [];
  if (q.bundle) notes.push(q.bundleSaving >= MIN_SAVING_SHOWN ? t("build.bundleSaves", { bundle: bName, amount: money(q.bundleSaving) }) : t("build.bundleIs", { bundle: bName }));
  if (monthly && q.savedVsList > 0) notes.push(t("build.savedVsList", { amount: money(q.savedVsList) }));
  if (q.upfront) notes.push(`${t("build.upfrontTotal", { amount: moneyRange(q.upfront.total) })} · ${t("build.upfrontSave", { amount: moneyRange(q.upfront.saving) })}`);
  return `<div class="panel summary" id="summary">
    <h2>${esc(t("build.summary"))}</h2>
    <div class="lines">${lines}${bundleLine}${extras}</div>
    <div class="total"><span>${esc(monthly ? t("build.perMonthTotal") : t("build.total"))}</span><b>${moneyRange(q.total)}</b></div>
    ${notes.map((n) => `<p class="good-note">${icon("check", "")}<span>${esc(n)}</span></p>`).join("")}
    ${q.deposit ? `<p class="hint">${esc(t("build.deposit", { amount: moneyRange(q.deposit) }))}</p>` : ""}
    ${monthly ? `<p class="hint">${esc(t("build.commit"))}</p>` : ""}
    <div class="actions">
      <button class="btn small" type="button" data-action="copy" data-fid="copy">${icon("copy")}${esc(t("build.share"))}</button>
      <button class="btn small ghost" type="button" data-action="reset" data-fid="reset">${esc(t("build.reset"))}</button>
    </div>
  </div>`;
}

function pageBuild() {
  const o = state.order;
  const q = quote(o, state.stage);
  const monthly = o.mode === "monthly";
  const base = prices();
  const rows = TIERS.map((tier) => {
    const r = q.lines.find((l) => l.tier === tier)?.rate ?? Math.floor((base[tier] * (100 - (monthly ? volumeStep(Math.max(1, q.count)).pct : 0))) / 100);
    const discounted = r < base[tier];
    return `<div class="tier-row">
      <div class="who"><b>${esc(tierName(tier))}</b>
        <span>${discounted ? `<s>${money(base[tier])}</s>` : ""}<span class="rate">${money(r)}</span> ${esc(t("ui.perVideo"))} · ${esc(t("ui.seconds", { n: SPECS[tier].seconds }))}</span>
      </div>
      ${stepper("mix", tier, o.mix[tier], tierName(tier))}
    </div>`;
  }).join("");
  const total = moneyRange(q.total);
  return `
  <div class="page-head"><h1>${esc(t("build.title"))}</h1><p>${esc(t("build.sub"))}</p></div>
  <div class="builder">
    <div style="display:grid;gap:18px">
      <div class="seg" role="group" aria-label="${esc(t("build.title"))}">
        <button type="button" data-action="mode" data-v="monthly" data-fid="mode-m" aria-pressed="${monthly}">${esc(t("build.monthly"))}</button>
        <button type="button" data-action="mode" data-v="oneoff" data-fid="mode-o" aria-pressed="${!monthly}">${esc(t("build.oneoff"))}</button>
      </div>
      <div class="panel">
        <p class="hint">${esc(monthly ? t("build.monthlyHint") : t("build.oneoffHint"))}</p>
        <div>${rows}</div>
        ${monthly ? volumeBox(q.count) : ""}
      </div>
      <div class="panel">
        <h2>${esc(t("build.addonsTitle"))}</h2>
        <div>
          ${addonRow("rush", "switch")}
          ${addonRow("captions", "switch")}
          ${addonRow("posting", "switch")}
          ${addonRow("covers", "count")}
          ${addonRow("extraRevisions", "count")}
          ${addonRow("filmingVisits", "count")}
          ${addonRow("private", "switch")}
          ${monthly ? addonRow("upfront", "switch") : ""}
        </div>
      </div>
    </div>
    <div class="summary-col">${summaryHtml(q)}</div>
  </div>
  ${q.count > 0 ? `<div class="total-bar" id="total-bar"><div><small>${esc(monthly ? t("build.perMonthTotal") : t("build.total"))}</small><b>${total}</b></div><a class="btn small" href="#summary" data-action="toSummary">${esc(t("build.summary"))} ${icon("chev")}</a></div>` : ""}`;
}

function pageQuiz() {
  const { step, answers } = state.quiz;
  const dotsHtml = `<div class="dots" aria-hidden="true">${QUESTIONS.map((_, i) => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div>`;
  if (step >= QUESTIONS.length) {
    const r = recommend(answers, state.stage);
    const name = r.bundle ? t(`packages.names.${r.bundle}`) : r.mode === "oneoff" ? t("quiz.oneoffResult", { tier: tierName(Object.keys(r.mix)[0]) }) : t("quiz.custom");
    return `<div class="quiz page-quiz">
      <div class="page-head"><h1>${esc(t("quiz.resultTitle"))}</h1></div>
      ${dotsHtml}
      <div class="result">
        <div class="card">
          <span class="name">${esc(name)}</span>
          <span class="mix">${mixChips(r.mix)}</span>
          <span class="price"><span class="big">${money(r.price)}</span><span class="unit">${r.mode === "monthly" ? esc(t("ui.perMonth")) : ""}</span></span>
          <ul class="reasons">${r.reasons.map((k) => `<li>${icon("check", "")}<span>${esc(t(`quiz.reasons.${k}`))}</span></li>`).join("")}</ul>
        </div>
        <button class="btn primary block" type="button" data-action="quizOpen" data-fid="q-open">${icon("build")}${esc(t("quiz.open"))}</button>
        <button class="btn ghost block" type="button" data-action="quizRetake" data-fid="q-retake">${esc(t("quiz.retake"))}</button>
      </div>
    </div>`;
  }
  const q = QUESTIONS[step];
  const opts = q.options
    .map(
      (v, i) => `<button class="option" type="button" data-action="answer" data-q="${q.id}" data-v="${v}" data-fid="ans-${q.id}-${v}" aria-pressed="${answers[q.id] === v}">
        <span class="letter" aria-hidden="true">${"ABCD"[i]}</span>${esc(t(`quiz.a.${q.id}.${v}`))}</button>`
    )
    .join("");
  return `<div class="quiz">
    <div class="page-head"><h1>${esc(t("quiz.title"))}</h1><p>${esc(t("quiz.sub"))}</p></div>
    ${dotsHtml}
    <p class="hint">${esc(t("quiz.step", { n: step + 1, total: QUESTIONS.length }))}</p>
    <h2 id="quiz-q">${esc(t(`quiz.q.${q.id}`))}</h2>
    <div class="options" role="group" aria-labelledby="quiz-q">${opts}</div>
    ${step > 0 ? `<button class="btn ghost" type="button" data-action="quizBack" data-fid="q-back">${icon("back")}${esc(t("ui.back"))}</button>` : ""}
  </div>`;
}

function pagePackages() {
  const cards = BUNDLES.map((b) => {
    const save = bundleSaving(b, state.stage);
    return `<button class="card${b.featured ? " featured" : ""}" type="button" data-action="bundle" data-id="${b.id}" data-fid="b-${b.id}">
      ${b.featured ? `<span class="badge">${icon("star", "")}${esc(t("packages.popular"))}</span>` : ""}
      <span class="name">${esc(t(`packages.names.${b.id}`))}</span>
      <span class="tagline">${esc(t(`packages.blurbs.${b.id}`))}</span>
      <span class="mix">${mixChips(b.mix)}${save >= MIN_SAVING_SHOWN ? `<span class="chip hot">${esc(t("packages.save", { amount: money(save) }))}</span>` : ""}</span>
      <span class="price"><span class="big">${money(bundlePrice(b, state.stage))}</span><span class="unit">${esc(t("ui.perMonth"))}</span></span>
      <span class="more">${esc(t("packages.customize"))} ${icon("chev")}</span>
    </button>`;
  }).join("");
  const rows = rateTable(state.stage)
    .map(
      (r) => `<tr><td>${r.max === Infinity ? `${r.min}+` : `${r.min}–${r.max}`}</td><td class="${r.pct ? "pct" : ""}">${r.pct ? `${r.pct}%` : esc(t("packages.none"))}</td>${TIERS.map((x) => `<td class="num">${money(r.rates[x])}</td>`).join("")}</tr>`
    )
    .join("");
  return `
  <div class="page-head"><h1>${esc(t("packages.title"))}</h1><p>${esc(t("packages.sub"))}</p></div>
  <div class="grid2">${cards}</div>
  <h2 class="section-title">${esc(t("packages.tableTitle"))}</h2>
  <p class="section-sub">${esc(t("packages.tableSub"))}</p>
  <div class="table-wrap"><table>
    <thead><tr><th>${esc(t("packages.colVideos"))}</th><th>${esc(t("packages.colDiscount"))}</th>${TIERS.map((x) => `<th class="num">${esc(tierName(x))}</th>`).join("")}</tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

const INFO_ICONS = {
  rules: { _: "turnaround", commit: "turnaround", mix: "swap", rollover: "rollover", extra: "plus" },
  policies: { _: "info", payment: "money", revisions: "revisions", delays: "length", portfolio: "lock", music: "music", footage: "folder" },
  process: { _: "list", call: "chat", onboarding: "palette", filming: "film", delivery: "folder", revise: "revisions", checkin: "chart" },
  included: { _: "check", shotlist: "list", sounds: "music", formats: "formats", report: "chart" },
};

function tile(iconId, title, body, fid) {
  return `<details class="tile" data-fid="${fid}"><summary><span class="row-icon">${icon(iconId)}</span><span>${esc(title)}</span><svg class="chev" aria-hidden="true"><use href="#i-chev"/></svg></summary><p>${esc(body)}</p></details>`;
}

function pageInfo() {
  const groups = ["included", "rules", "process", "policies"]
    .map((g) => {
      const items = t(`info.${g}`);
      const tiles = Object.keys(items)
        .map((k) => tile(INFO_ICONS[g][k] || "info", items[k][0], items[k][1], `info-${g}-${k}`))
        .join("");
      return `<section class="info-group"><h2>${icon(INFO_ICONS[g]._)}${esc(t(`info.groups.${g}`))}</h2><div class="tiles">${tiles}</div></section>`;
    })
    .join("");
  return `<div class="page-head"><h1>${esc(t("info.title"))}</h1><p>${esc(t("info.sub"))}</p></div>${groups}`;
}

// ---------- Shell ----------
function renderNav() {
  const pages = state.coachOpen ? [...PAGES, "coach"] : PAGES;
  $("#tabs").innerHTML = pages
    .map(
      (p) => `<a class="tab${p === "coach" ? " coach-tab" : ""}" href="#${p}" ${state.page === p ? 'aria-current="page"' : ""}>${icon(NAV_ICON[p])}<span>${esc(t(`ui.nav.${p}`))}</span></a>`
    )
    .join("");
  $("#tabs").setAttribute("aria-label", t("ui.nav.tiers"));
  $("#settings-btn").setAttribute("aria-label", t("ui.settings"));
  $("#settings-btn").title = t("ui.settings");
}

function renderBanner() {
  const el = $("#banner");
  const parts = [];
  if (state.stage !== CURRENT_STAGE)
    parts.push(`<span>${esc(t("ui.previewStage", { stage: t(`stages.${state.stage}`) }))}</span><button class="btn small" type="button" data-action="stageReset">${esc(t("ui.previewOff"))}</button>`);
  if (state.newVersion)
    parts.push(`<span>${esc(t("ui.newVersion"))}</span><button class="btn small primary" type="button" data-action="reload">${esc(t("ui.refresh"))}</button>`);
  el.hidden = parts.length === 0;
  el.innerHTML = parts.join("");
}

function renderFooter() {
  $("#foot").innerHTML = `<div class="foot-inner">
    <span>${esc(t("ui.footerPrivacy"))} · v${VERSION}</span>
    <a class="made" href="https://ogabrielkrl.github.io/" target="_blank" rel="noopener"><img src="assets/studio-signature.svg" alt="${esc(t("ui.footerMadeBy"))}" width="98" height="25"></a>
  </div>`;
}

function renderSettings() {
  const theme = store.get("theme", "system");
  $("#settings").innerHTML = `
    <div><h2>${esc(t("ui.language"))}</h2><div class="seg" role="group" aria-label="${esc(t("ui.language"))}">
      ${LANGS.map((l) => `<button type="button" data-action="lang" data-v="${l.id}" lang="${l.html}" aria-pressed="${lang() === l.id}">${l.label}</button>`).join("")}
    </div></div>
    <div><h2>${esc(t("ui.theme"))}</h2><div class="seg" role="group" aria-label="${esc(t("ui.theme"))}">
      ${["system", "dark", "light"].map((m) => `<button type="button" data-action="theme" data-v="${m}" aria-pressed="${theme === m}">${esc(t(`ui.themes.${m}`))}</button>`).join("")}
    </div></div>`;
  $("#settings").setAttribute("aria-label", t("ui.settings"));
}

function render({ animate = false } = {}) {
  const fid = document.activeElement?.dataset?.fid;
  const main = $("#main");
  const html =
    state.page === "build" ? pageBuild()
    : state.page === "quiz" ? pageQuiz()
    : state.page === "packages" ? pagePackages()
    : state.page === "info" ? pageInfo()
    : state.page === "coach" ? coachPage(ctx)
    : pageTiers();
  // Keep open info cards open across re-renders
  const open = [...main.querySelectorAll("details[open]")].map((d) => d.dataset.fid);
  main.innerHTML = `<div class="${animate ? "page" : ""}">${html}</div>`;
  open.forEach((f) => main.querySelector(`details[data-fid="${f}"]`)?.setAttribute("open", ""));
  if (fid) main.querySelector(`[data-fid="${CSS.escape(fid)}"]`)?.focus({ preventScroll: true });
  renderNav();
  renderBanner();
  document.title = state.page === "tiers" ? t("meta.title") : `${t(`ui.nav.${state.page}`)} · ${t("meta.title")}`;
  watchSummary();
}

let io;
function watchSummary() {
  io?.disconnect();
  const bar = $("#total-bar");
  const sum = $("#summary");
  if (!bar || !sum || !("IntersectionObserver" in window)) return;
  io = new IntersectionObserver(([e]) => bar.classList.toggle("hide", e.isIntersecting), { threshold: 0.15 });
  io.observe(sum);
}

function go(page) {
  if (location.hash !== `#${page}`) location.hash = page;
  else route();
}

function route() {
  let page = location.hash.replace("#", "") || "tiers";
  if (page === "summary") return; // in-page jump
  if (page === "coach") {
    state.coachOpen = true;
    store.set("coach", true);
  }
  if (![...PAGES, "coach"].includes(page)) page = "tiers";
  const changed = page !== state.page;
  state.page = page;
  render({ animate: true });
  if (changed) {
    window.scrollTo({ top: 0 });
    $("#main").focus({ preventScroll: true });
  }
}

// ---------- Sheet ----------
function openSheet(html, labelledBy = "sheet-title") {
  const sheet = $("#sheet");
  sheet.innerHTML = html;
  sheet.setAttribute("aria-labelledby", labelledBy);
  if (typeof sheet.showModal === "function") sheet.showModal();
  else sheet.setAttribute("open", "");
}
function closeSheet() {
  const sheet = $("#sheet");
  if (sheet.open) sheet.close?.() ?? sheet.removeAttribute("open");
}

// ---------- Actions ----------
function setMix(mix, mode = "monthly") {
  state.order.mode = mode;
  state.order.mix = Object.fromEntries(TIERS.map((x) => [x, mix[x] || 0]));
  saveOrder();
}

function summaryText() {
  const q = quote(state.order, state.stage);
  const out = [t("build.summary") + ":"];
  q.lines.forEach((l) => out.push(`• ${t("build.lineVideos", { qty: l.qty, tier: tierName(l.tier), rate: money(l.rate) })}`));
  if (q.bundle) out.push(`• ${t("build.bundleIs", { bundle: t(`packages.names.${q.bundle}`) })}`);
  q.extras.forEach((e) => out.push(`• ${t(`build.lineExtra.${e.id}`, { qty: e.qty })}: ${moneyRange([e.min, e.max])}`));
  out.push(`${q.mode === "monthly" ? t("build.perMonthTotal") : t("build.total")}: ${moneyRange(q.total)}`);
  if (q.upfront) out.push(t("build.upfrontTotal", { amount: moneyRange(q.upfront.total) }));
  if (q.deposit) out.push(t("build.deposit", { amount: moneyRange(q.deposit) }));
  out.push(location.href.split("#")[0]);
  return out.join("\n");
}

const actions = {
  tier: (el) => openSheet(tierSheet(el.dataset.tier)),
  closeSheet,
  tiersView: (el) => { state.tiersView = el.dataset.v; render(); },
  pick: (el) => {
    const tier = el.dataset.tier;
    if (countOf(state.order.mix) === 0) state.order.mix[tier] = 1;
    else if (!state.order.mix[tier]) state.order.mix[tier] = 1;
    saveOrder();
    closeSheet();
    go("build");
  },
  mode: (el) => { state.order.mode = el.dataset.v; saveOrder(); render(); },
  mix: (el) => {
    const k = el.dataset.key;
    state.order.mix[k] = Math.max(0, Math.min(40, (state.order.mix[k] || 0) + Number(el.dataset.d)));
    saveOrder();
    render();
  },
  count: (el) => {
    const k = el.dataset.key;
    state.order.addons[k] = Math.max(0, Math.min(40, (state.order.addons[k] || 0) + Number(el.dataset.d)));
    saveOrder();
    render();
  },
  toggle: (el) => {
    const k = el.dataset.key;
    state.order.addons[k] = !state.order.addons[k];
    saveOrder();
    render();
  },
  reset: () => { state.order = normalizeOrder(null); saveOrder(); render(); },
  copy: async () => {
    const text = summaryText();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = Object.assign(document.createElement("textarea"), { value: text });
      document.body.append(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    toast(t("build.copied"));
  },
  toSummary: (el, e) => { e.preventDefault(); $("#summary")?.scrollIntoView({ behavior: "smooth", block: "start" }); },
  answer: (el) => {
    state.quiz.answers[el.dataset.q] = el.dataset.v;
    // "Just one video": skip the budget question, it's a one-off price
    state.quiz.step += 1;
    if (state.quiz.answers.freq === "one" && QUESTIONS[state.quiz.step]?.id === "budget") state.quiz.step += 1;
    render();
    $("#main .options button, #main [data-action=quizOpen]")?.focus({ preventScroll: true });
  },
  quizBack: () => {
    state.quiz.step = Math.max(0, state.quiz.step - 1);
    if (state.quiz.answers.freq === "one" && QUESTIONS[state.quiz.step]?.id === "budget") state.quiz.step -= 1;
    render();
  },
  quizRetake: () => { state.quiz = { step: 0, answers: {} }; render(); },
  quizOpen: () => {
    const r = recommend(state.quiz.answers, state.stage);
    setMix(r.mix, r.mode);
    go("build");
  },
  bundle: (el) => {
    const b = BUNDLES.find((x) => x.id === el.dataset.id);
    setMix(b.mix, "monthly");
    go("build");
  },
  lang: async (el) => { await setLang(el.dataset.v); renderSettings(); renderFooter(); render(); },
  theme: (el) => { store.set("theme", el.dataset.v); applyTheme(); renderSettings(); },
  stageReset: () => { state.stage = CURRENT_STAGE; store.remove("stage"); render(); },
  reload: () => location.reload(),
};

// The coach module gets what it needs through this object.
const ctx = {
  state, t, esc, icon, money, tierName, mixText, render, store,
  setStage(s) {
    state.stage = s;
    if (s === CURRENT_STAGE) store.remove("stage");
    else store.set("stage", s);
    render();
  },
  leave() { state.coachOpen = false; store.set("coach", false); go("tiers"); },
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const name = el.dataset.action;
  if (actions[name]) actions[name](el, e);
  else coachAction(name, el, ctx, e);
});

// Settings pop-over
function toggleSettings(force) {
  const pop = $("#settings");
  const open = force ?? pop.hidden;
  pop.hidden = !open;
  $("#settings-btn").setAttribute("aria-expanded", String(open));
  if (open) pop.querySelector("button[aria-pressed=true]")?.focus();
}
$("#settings-btn").addEventListener("click", (e) => { e.stopPropagation(); toggleSettings(); });
document.addEventListener("click", (e) => {
  if (!$("#settings").hidden && !e.target.closest("#settings, #settings-btn")) toggleSettings(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#settings").hidden) { toggleSettings(false); $("#settings-btn").focus(); }
});
$("#sheet").addEventListener("click", (e) => { if (e.target === $("#sheet")) closeSheet(); }); // tap outside

// Theme
const lightQuery = matchMedia("(prefers-color-scheme: light)");
function applyTheme() {
  const pref = store.get("theme", "system");
  const dark = pref === "dark" || (pref === "system" && !lightQuery.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]').content = dark ? "#15181C" : "#F6F3EC";
}
lightQuery.addEventListener?.("change", applyTheme);

// Secret door: tap the logo 5 times quickly to open the coach.
let taps = 0;
let tapTimer;
$("#brand").addEventListener("click", () => {
  taps += 1;
  clearTimeout(tapTimer);
  tapTimer = setTimeout(() => (taps = 0), 1500);
  const brand = $("#brand");
  brand.classList.toggle("spin");
  if (taps >= 5) {
    taps = 0;
    go("coach");
  } else if (taps === 1 && state.page !== "tiers" && state.page !== "coach") go("tiers");
});

// "New version, refresh" when the live site changes while the page is open.
async function checkVersion() {
  try {
    const res = await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const { version } = await res.json();
    if (version && version !== VERSION && !state.newVersion) { state.newVersion = true; renderBanner(); }
  } catch { /* offline: try again later */ }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkVersion(); });

// Start
window.addEventListener("hashchange", route);
window.addEventListener("error", (e) => console.error("Page error:", e.message));
(async function start() {
  applyTheme();
  await setLang(initialLang());
  renderSettings();
  renderFooter();
  route();
  setTimeout(checkVersion, 5000);
})();
