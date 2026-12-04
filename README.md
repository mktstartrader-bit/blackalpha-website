# Black Alpha - website redesign concept

**Live:** https://black-alpha-redesign.vercel.app

A redesign concept, built to the 2026 BLACKALPHA brand kit, for [blackalphaglobal.com](https://www.blackalphaglobal.com/),
built with the company's real copy, logo, and photography.

Static site. No build step, no framework, no package manager.

## Run it

```bash
python3 -m http.server 8899
# http://localhost:8899
```

## Layout

```
index.html                 home
about.html                 about us
assets/css/site.css        shared stylesheet for both pages
assets/js/site.js          shared behaviour, every block guards its own elements
assets/img/                photography and the Black Alpha logo
vercel.json                static hosting config: clean URLs, caching, security headers
build-artifact.py          bundles everything into one self-contained file
```

## Design system

Built to the **BLACKALPHA 2026 brand kit** ("Make Strategy Move").

| Brand colour | Hex | Use |
|---|---|---|
| Black | `#000000` | primary ground |
| White | `#FFFFFF` | type on dark, light sections |
| Graphite | `#50555B` | section ground (`.t-grey`), muted text on white |
| Lime | `#E6FF28` | signal only: labels, primary actions, the mark, active states |

Sections carry their own theme with `.t-light` / `.t-dark` / `.t-grey` / `.t-lime`,
which swap one token set (`--bg --fg --muted --line --surface --accent --btn-*`).
Lime never appears as text on white; on light grounds it is only a fill behind
black text.

**Logo.** The wordmark and the gradient "A" mark are vector traces of the kit's
artwork (`assets/img/blackalpha-*.svg`, `favicon.svg`). Replace them with the
designer's master SVGs when available.

**Type.** The brand face is Aktiv Grotesk Extended (licensed). Until a webfont
licence is in place, Archivo at its widest width axis (`font-stretch:125%`)
stands in; swap the family in `--font` once licensed.

Corners are tight (10 / 6 / 4px): the identity is sharp and extended.

## Motion

No scroll-linked animation, no pinning, no canvas, no blend modes, and exactly
one `backdrop-filter` on the page (the nav). Reveals are a single
IntersectionObserver plus CSS transitions; the expanding panels are a CSS
`flex-grow` transition. Measured over a full-page scroll at 1440x900:

| | before | now |
|---|---|---|
| median frame | 33.3ms | **16.7ms** |
| 95th percentile | 99.9ms | **17.6ms** |
| worst frame | 1017ms | **17.8ms** |
| frames below 30fps | 46.2% | **0%** |

The hero is the one place glass and animation are used. Its drifting light
layers animate `transform` only and are paused by an IntersectionObserver the
moment the hero leaves the viewport, and `backdrop-filter` is limited to three
elements page-wide (the nav and two hero cards). Hero chips use a solid
translucent fill instead, which reads the same at that size for no compositing
cost.

Images are served responsively (`srcset` / `sizes`); a 390px viewport pulls a
60KB hero instead of the 475KB original, and the chosen candidate is
preloaded to protect LCP. Touch targets meet the 44px minimum on small
viewports and coarse pointers.

## Self-contained bundle

`build-artifact.py` inlines the fonts, images, and GSAP as data URIs and strips the
document shell, producing a single file for hosts that block external requests.

```bash
python3 build-artifact.py
```

## Caching

`site.css` and `site.js` have stable filenames, so they are served
`max-age=0, must-revalidate`, never `immutable`. Immutable caching on an
unversioned filename strands returning visitors on the previous deploy's
stylesheet; that happened once here and is worth not repeating. Images get a
week of freshness with background revalidation.

## Content

Copy comes from the client's live site, with two corrections worth flagging:

- Their About hero reads *"expert strategy! Black we deliver management
  consulting services"*. The stray fragment is dropped here.
- Purpose, vision, mission, values, the four-stage approach and the
  differentiators now come from the 2026 brand kit, which also resolves the
  earlier mission/vision mix-up between the old homepage and About page.

## Known limits

- **Photography is licensed stock** from Unsplash (`assets/img/u-*.webp`), used because
  the client's own imagery maxes out around 821px. Replace with real brand photography
  before launch.
- **Fonts.** `index.html` links Geist from Google Fonts for a zero-build preview.
  Self-host via `next/font` or `@font-face` before going live.
- **Contact form.** Validation and states are real; submission is stubbed. Wire the
  handler in `index.html` to the live endpoint.
- **No invented metrics.** Black Alpha publishes no public performance figures, so
  none appear here. The hero counters state only what is verifiable from their own
  site (seven practices; UAE, GCC, international coverage).
