# Aerovation — ARES

> **Less contamination — more elevation.**

The official website for **Aerovation** and our innovation **ARES** (Aerospace Residue Elimination Service), developed for the [CONRAD Challenge](https://conrad.spacecenter.org/) (Aviation & Aerospace category) by a team of sixth form students.

Live at **https://aerovation.uk** (GitHub Pages with a custom domain, see `CNAME`).

---

## How the site is put together

The site is plain HTML, CSS and JavaScript. GitHub Pages serves the files exactly as they are, with no build step on GitHub.

The **header, footer and shared `<head>` lines** live once, in `partials/`. After editing them (or any CSS/JS), run from this folder:

```bash
python tools/build.py
```

This copies the partials into every page (between the `<!-- @include … -->` / `<!-- @end … -->` markers — never edit inside those by hand), marks the current page in the nav, stamps CSS/JS links with a content hash so visitors always get the latest version, and updates the "Site updated" month in the footer. Commit the updated pages afterwards.

`404.html` is not built from the partials (see below), but the script keeps its stylesheet link up to date.

### Files

- `index.html` — Home. A pinned, scroll-driven scene of ARES in six chapters (the product, where it sits behind the HP compressor, charge, push, dump, result), then the flight sand budget (planning or nominal case), why the HP compressor exit, the cost to the engine (numbers that roll into place), the money, the roadmap, common questions and a call to action. In the scene you can drag to turn the model and use the left and right arrow keys to step between chapters; on large screens a small log shows grains being captured or bouncing.
- `ares.html` — ARES technical data, with a sticky section nav: design at a glance (with a section drawing of one gap), air conditions, the three proofs (sparking, charging, drift), capture per flight with the slit pass-rate calculator, pressure loss, mass, power and dump flow, other checks, what is proven and what needs testing, and money.
- `about.html` — The team: one card per director (initial avatars until photos exist).
- `contact.html` — Contact lines (with a button that copies the email address) and topic cards that open a pre-filled email.
- `404.html` — Not built from the partials: it uses root paths (`/assets/…`) so it works at any missing URL. The build script still updates its stylesheet and script links. `assets/js/nf.js` draws sand that the pointer charges and pushes through a slotted wall.
- `partials/` — Shared head, header and footer (see above).
- `tools/build.py` — The sync script.
- `assets/css/styles.css` — Design system: fonts, theme tokens (dark by default, light "paper" theme on the theme button), components, print styles.
- `assets/js/core-scene.js` — The home page scene: a see-through model of ARES drawn on a canvas (75 ring gaps between r 0.27 and 0.53 m, charge stage 6 cm, push stage 8 cm), with sand grains that charge, drift to the slotted walls and leave through the slits. The scroll moves the camera between chapters; it also drives the chapter captions, counter and side rail. It stops when off screen and shows still frames for reduced-motion users.
- `assets/js/main.js` — Smooth wheel scrolling (desktop mouse and trackpad only; `window.aresScroll`), in-page links that glide, theme switch, header state, the back light and the card-edge light that follow the mouse, charts that draw in once, rolling numbers (`data-roll`), sliding segmented switches, the copy button, the sand budget switch, the slit pass-rate calculator, the data page's section nav and glossary pop-ups.
- `assets/fonts/` — Self-hosted Manrope and Rajdhani (SIL Open Font License, see `LICENSE.txt`).
- `assets/img/` — The ARES "capture rings" logo set, plus team photos:
  - `logo.svg` / `logo-light.svg`: full lockup (symbol + ARES + AEROVATION) for dark / light backgrounds
  - `logo-mark.svg` / `logo-mark-light.svg`: symbol only, dark / light backgrounds
  - `logo-mono-white.svg` / `logo-mono-black.svg`: one-colour versions for print, merchandise and slides
  - `favicon.svg` (simplified), `apple-touch-icon.png` (phone home screen), `og-image.png` (link previews); `favicon.ico` sits in the site root for browsers and tools that ask for it there
  - On the site itself the mark is inline SVG in `partials/header.html` and `partials/footer.html`, so it follows the theme.
- `robots.txt`, `sitemap.xml` — Search engine hints.

### Design rules

- **Colours:** orange is the Aerovation brand, as on the original site: main buttons and the Contact pill (the orange gradient `--brand-grad`), active states, section labels, headline numbers and one accent phrase per big heading (`.t-brand`). Orange is also the colour of sand in the charts and the scene. Cyan = charge, what ARES does. Everything else is neutral. No gradients on text or charts, and the orange glow on buttons appears only on hover.
- **Type:** Manrope for headings and text; Rajdhani for instrument-style numbers; the system monospace for small labels and units.
- **Numbers:** every figure comes from the ARES calculations (7 December 2026); money figures follow the team finance plan (17 December 2026: Middle East fuel at $165.01 a barrel, weight fuel at 0.03 kg per kg per hour). Planning and nominal cases are always named.
- **Phones (under 768px):** a bottom tab bar replaces the header links; the scene keeps working, with the captions under it.
- **Scrolling:** on desktop the mouse wheel glides instead of jumping, and the scene's camera eases after the scroll. Touch screens, keyboards and reduced-motion users scroll natively.
- **Back light:** a soft orange light with a small cyan core sits behind every page (`.backlight`, made by `main.js`). On desktop it follows the mouse, brightens over things you can click and flares on a click; nearby cards catch it on their edges, the big footer "ARES" fills with it, and the rings in the page headers shift against it. At rest (mouse away, touch screens) it burns at half strength in the top right; a tap moves it on phones; reduced-motion users get it standing still. Sections are see-through so it shows behind all of them: raised sections use the `--raise` tint, not a solid colour. Strength per theme is `--bl-k`.
- **Motion:** the scene is the one big moving piece. Elsewhere: a one-time entrance on page heroes, charts that draw in once, and hover/press feedback on buttons and cards. Reduced-motion users get the same content with still frames.
- **Print / Save as PDF:** a print stylesheet at the end of `styles.css` prints every page black on white with all chapters and tables shown.

---

## Previewing locally

```bash
python -m http.server 8080
```

Then open http://localhost:8080. (Opening the HTML files directly from disk will not load everything correctly.)

---

## Common edits

- **Team photos:** put them in `assets/img/team/` and follow the comment above the team list in `about.html` (each avatar's initial can be swapped for an `<img>`).
- **New numbers from the model:** the home page facts and charts are in `index.html`; the per-phase capture values for the sand budget and the calculator's fit are at the top of their blocks in `assets/js/main.js`; the tables are in `ares.html`. Keep them in step.
- **The scene:** camera positions per chapter are the `KEYS` list near the top of `assets/js/core-scene.js`; chapter text is in `index.html`.
- **Instagram:** the account is [@aerovation_ares](https://www.instagram.com/aerovation_ares/); its link sits in `partials/footer.html` and `contact.html`.
- **Visitor statistics (optional):** a privacy-friendly service such as GoatCounter needs an account; once you have one, add its script tag to `partials/head.html` and run the build.

---

© 2026 Aerovation. All rights reserved.
