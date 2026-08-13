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
index.html                 the page (inline CSS + JS)
assets/img/                brand photography and logo, pulled from the live site
assets/js/                 GSAP 3.12.5 + ScrollTrigger, vendored
vercel.json                static hosting config: clean URLs, asset caching, security headers
build-artifact.py          bundles everything into one self-contained file
```

## Design system

| Token | Value | Role |
|---|---|---|
| `--void` | `#050506` | page ground, near-black rather than pure |
| `--smoke` | `#17171c` | raised surface under reduced transparency |
| `--paper` | `#f6f6f4` | primary text, and the only "accent" |
| `--g-300` | `#b9b9c0` | body copy |
| `--g-500` | `#84848d` | labels and meta |

Zero chroma throughout: contrast carries the hierarchy. Type is Geist with
Geist Mono for figures. Radii are locked to surfaces `26px`, inner `16px`,
interactive full-pill.

## Motion

GSAP + ScrollTrigger drive the choreography:

- preloader counter into a curtain wipe, straight into a per-character hero reveal
- hero image parallaxes slower than the headline
- manifesto pins and its words ignite on scrub
- "Why clients trust us" pins and pans horizontally
- magnetic buttons, 3D card tilt, cursor spotlight, inertial testimonial drag

**Static mode** is a first-class path, not an afterthought. If the viewer prefers
reduced motion *or* GSAP fails to load, `<html>` gets `.static`: the preloader is
removed, every reveal is forced visible, and the horizontal pan degrades to a
vertical stack. The page stays fully legible and operable with no timeline running.

## Self-contained bundle

`build-artifact.py` inlines the fonts, images, and GSAP as data URIs and strips the
document shell, producing a single file for hosts that block external requests.

```bash
python3 build-artifact.py
```

## Known limits

- **Image resolution.** The source photography maxes out around 821px, below what a
  full-bleed hero wants. The hero atmosphere is rendered in Canvas so it stays
  resolution-independent, but supplying 2400px+ photography would sharpen it further.
- **Fonts.** `index.html` links Geist from Google Fonts for a zero-build preview.
  Self-host via `next/font` or `@font-face` before going live.
- **Contact form.** Validation and states are real; submission is stubbed. Wire the
  handler in `index.html` to the live endpoint.
- **No invented metrics.** Black Alpha publishes no public performance figures, so
  none appear here. The hero counters state only what is verifiable from their own
  site (seven practices; UAE, GCC, international coverage).
