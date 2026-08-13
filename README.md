# Black Alpha - website redesign concept

**Live:** https://black-alpha-redesign.vercel.app

A cinematic monochrome redesign concept for [blackalphaglobal.com](https://www.blackalphaglobal.com/),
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

| Token | Value | Role |
|---|---|---|
Sections carry their own theme with `.t-light` / `.t-dark`, which swap one token
set. Components never hardcode a colour, so any block renders correctly in
either theme and the page can alternate light and dark freely.

| Token | Light | Dark |
|---|---|---|
| `--bg` | `#ffffff` | `#0b0b0d` |
| `--fg` | `#0b0b0d` | `#f7f7f5` |
| `--muted` | `#5d5d66` | `#9c9ca5` |
| `--faint` | `#6b6b74` | `#8e8e97` |
| `--surface` | `#f5f5f3` | `#16161a` |

Zero chroma throughout: contrast carries the hierarchy. Type is Geist with
Geist Mono for figures. Radii are locked to surfaces `20px`, inner `12px`,
interactive full-pill. Every text token passes WCAG AA in both themes.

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
- Mission and vision are labelled one way on their homepage and the opposite
  way on their About page. This build follows the About page: mission is *"to
  outperform, not just perform"*, vision is *"to stay close to you"*. Worth
  settling before launch so the two pages agree.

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
