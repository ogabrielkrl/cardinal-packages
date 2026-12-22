# Cardinal Video Packages

A page for Cardinal's short-form video editing packages (TikTok, YouTube Shorts, Instagram Reels).
Clients see the tiers as cards, build a monthly package with a live price, or take a 4-question quiz.
There's also a hidden sales coach for the editor.

Plain HTML, CSS and JavaScript. No build step, no tracking, nothing loaded from other sites.

## Run it on your PC

```
node scripts/serve.mjs
```

Then open http://127.0.0.1:5173. (Opening `index.html` directly won't work, because browsers block JavaScript modules from files.)

## Change a price

Every price and rule lives in **`js/data.js`**. Edit it there, then run the tests:

```
node --test tests
```

To move to the next price stage for everyone, change `CURRENT_STAGE` in `js/data.js` (`"now"`, `"after5"` or `"after10"`).

## Change the text

- `js/i18n/en.js` has every word in English.
- `js/i18n/pt.js` (Portuguese, Brazil) and `js/i18n/es.js` (Spanish) use the same keys.

A missing translation shows the English text.

## The hidden coach

Tap the compass logo 5 times quickly, or open `#coach`. It has pitch cards, flashcards, practice for client objections, the call script and a price-stage preview.
The preview changes prices only on your own device.
It's **hidden, not secret**: the code is public, so don't put anything private in it.

## Publish on GitHub Pages

1. Push this folder to a public repository named `cardinal-packages`.
2. Go to **Settings → Pages**, set the source to the `main` branch and the `/ (root)` folder, then save.
3. The site appears at `https://itsbryfrost.github.io/cardinal-packages/`.

For each release, bump `VERSION` in `js/data.js` and `version.json` to the same number, and add a `changelog.json` entry.
When the number changes, pages people already have open show "A new version is ready".

## Files

| Path | What it is |
|---|---|
| `index.html` | The page shell and icons |
| `css/styles.css` | All styles; colors come from the theme tokens at the top |
| `js/data.js` | Prices, discounts, add-ons, bundles |
| `js/pricing.js` | Price math (tested) |
| `js/quiz.js` | Quiz recommendation (tested) |
| `js/app.js` | Pages and interactions |
| `js/coach.js` | Hidden sales coach |
| `js/i18n/` | Text in three languages |
| `docs/` | Project card and studio checklist (kept on the PC only, not in the repo) |
