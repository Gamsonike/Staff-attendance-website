# Presently style guide

## Tokens

The site uses the app's default brand colours (forest base `#0F3D2A`, olive-gold accent `#B3B349`) so the screenshots and the site look like one product. All values live at the top of `styles.css`.

| Role | Light | Dark |
|---|---|---|
| Page | `#F4F6F0` | `#07140E` |
| Card | `#FFFFFF` | `#0C1D15` |
| Quiet panel | `#E9EEE6` | `#12281D` |
| Text | `#12211A` | `#EAF2EC` |
| Muted text | `#45574C` | `#A8BCAF` |
| Links, focus ring | `#1A5632` | `#D4D47A` |
| Primary button | `#1A5632`, white text | `#B3B349`, `#0B1A12` text |
| Kicker text | `#5E5E10` | `#D4D47A` |
| Hero and footer band (both themes) | `#0F3D2A` to `#0A2219`, text `#FFFFFF` / `#B6C8BC`, accent `#B3B349` | same |

- In light theme, the olive-gold accent is a fill only, never text on a light background (it fails contrast).
- Every text pair is at least 4.5:1, and borders and focus rings are at least 3:1. `tools/check-site.js` checks this; add any new pair there.
- Font: Inter, self-hosted in `fonts/` (SIL Open Font License, `fonts/OFL.txt`). No fonts or scripts from other websites.

## Components

- **Buttons.** Primary button: a filled pill. Outline button: a transparent pill with a 2px border. Minimum height 48px.
- **Cards.** Card surface, 1px border, 18px radius.
- **Warning card (`.card-warn`).** For limitations and draft notices.
- **Device frames.** Laptop, phone and tablet frames are drawn in CSS (`.device-laptop`, `.device-phone`, `.device-tablet`) around the screenshots in `images/screens/`.
- **Screenshot pairs.** Each screenshot appears twice, as `.shot-light` and `.shot-dark`, and only the one for the current theme is shown.
- **Forms.** Visible labels, 48px fields and a clear focus ring.
- **Motion.** Minimal, and switched off when the device asks for reduced motion.
- **Particle background (`.pbg`, `particles.js`).** Dark bands only (hero, a CTA band, footer): forest gradient, faint halftone dots, a dotted ribbon of particles, vignette and grain. Colours are the `--pbg-*` variables in `styles.css`. Tune with `data-preset` (`subtle`, `balanced`, `dramatic`) or `data-intensity` (0 to 1). The footer is drawn once and never animates. Never used on light sections.
- **Winter theme (`winter.js`).** From 1 December to 6 January it replaces the particle ribbon in the dark bands with northern lights, stars, snowy pines (one is a lit Christmas tree) and snowfall, and adds a few flakes over the light sections with a "Snow on/off" button (bottom-left, remembered). It loads before `particles.js`; outside the season it does nothing. Preview with `?winter=1`, hide with `?winter=0`. No page snow for reduced motion.
- **Page header band (`.page-hero`).** Pricing and the legal pages open on a short forest band with the particle background (`cta` variant when centred, `band` when left-aligned).
- **Light-section texture.** Every `.section` has faint halftone dots and a soft olive-gold glow in one corner (top-right, then bottom-left on alternate sections), set by `--tex-dot` and `--tex-glow`.
- **Homepage hero slider.** Slide content lives only in `data/hero-slides.json`. After editing it, run `cd tools && npm run hero` to rewrite the slider in `index.html` (`npm run check` fails if you forget). The timing is `SLIDE_DURATION_MS` at the top of `hero-slider.js`. Slide 1 is the original hero and is what shows without JavaScript.
- **Scroll reveal and hover.** `site.js` fades and lifts cards, steps and section headings in once as they scroll into view (never anything already on screen), and cards lift slightly on hover. Both are off for reduced motion, and nothing is hidden without JavaScript.

## Content rules

- Only claim what `FEATURES.md` marks as **Built**. Features marked Partial or Not built are not mentioned as available.
- State the limits honestly (see the Security section of the homepage).
- Screenshots come only from the fictional demo database (`tools/demo-db.js`). Never use real names, numbers or client logos.
- Prices are placeholders until decided. The legal pages are templates for a lawyer to review and stay `noindex` until they are approved.
