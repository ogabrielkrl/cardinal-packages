// Saves small things in this browser only. Never breaks the page if storage is blocked or broken.
const PREFIX = "cvp.";
const FORMAT = 1; // bump and migrate below if the saved shape changes

function read(key) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw == null) return undefined;
    const box = JSON.parse(raw);
    if (!box || box.v !== FORMAT) return undefined; // unknown format: start fresh
    return box.d;
  } catch {
    return undefined; // broken value: ignore it, defaults take over
  }
}

export const store = {
  get(key, fallback) {
    const v = read(key);
    return v === undefined ? fallback : v;
  },
  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify({ v: FORMAT, d: value }));
    } catch {
      /* private mode or full: the page still works, it just won't remember */
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {}
  },
};
