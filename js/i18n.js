// Text system: three languages, English fills any gap.
import en from "./i18n/en.js";
import { store } from "./store.js";

export const LANGS = [
  { id: "en", label: "English", html: "en" },
  { id: "pt", label: "Português", html: "pt-BR" },
  { id: "es", label: "Español", html: "es" },
];

let dict = en;
let current = "en";

export function lang() {
  return current;
}

export function initialLang() {
  const saved = store.get("lang");
  if (LANGS.some((l) => l.id === saved)) return saved;
  for (const l of navigator.languages || [navigator.language || "en"]) {
    const code = String(l).slice(0, 2).toLowerCase();
    if (LANGS.some((x) => x.id === code)) return code;
  }
  return "en";
}

export async function setLang(id) {
  if (!LANGS.some((l) => l.id === id)) id = "en";
  try {
    dict = id === "en" ? en : (await import(`./i18n/${id}.js`)).default;
  } catch (err) {
    console.warn("Language file missing, using English:", id, err);
    dict = en;
    id = "en";
  }
  current = id;
  store.set("lang", id);
  document.documentElement.lang = LANGS.find((l) => l.id === id).html;
}

function dig(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function fill(str, vars) {
  return String(str).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
}

/** t("build.title"), t("ui.videos", {n: 3}) for plurals. Returns strings, arrays or objects. */
export function t(path, vars) {
  let v = dig(dict, path);
  if (v == null || v === "") v = dig(en, path);
  if (v == null) return path;
  if (v && typeof v === "object" && !Array.isArray(v) && "one" in v && "other" in v && vars && "n" in vars) {
    v = vars.n === 1 ? v.one : v.other;
  }
  if (typeof v === "string") return fill(v, vars);
  if (Array.isArray(v)) return v.map((x) => (typeof x === "string" ? fill(x, vars) : x));
  return v;
}

export function money(n) {
  return "$" + Math.round(n).toLocaleString("en-US");
}

export function moneyRange([min, max]) {
  return min === max ? money(min) : `${money(min)}–${money(max)}`;
}
