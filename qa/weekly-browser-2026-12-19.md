# Weekly browser compatibility candidate — 2026-12-19

**Unmerged development candidate only.** Production entry points, old bookmark URLs, alpha.14 distribution, published bank sources and existing external pins remain unchanged. A candidate build is generated under 2.0.0-alpha.15. Do not publish, merge or promote it without the normal release review.

## Observed finding and correction
The Hebrew recursion trace initially contained logical `1 / 10 — Factorial(3)`; in the Chromium 133 screenshot, the visible counter was reversed to 10 / 1. Browser Range coordinates confirmed reversal (first digit x=304, total x=275.55); in English the visual order was correct but unisolated. Fix: put the numeric counter in its own LTR bdi and the label in a separate dir=auto bdi. No SVG geometry or semantic model changes. The correction applies to all step traces.

Run:
```
node scripts/build-v2.js --check
node tests/test.js
python tests/browser-bidi-regression.py --bundle dist/v2.0.0-alpha.15/educational-diagrams.js --browser PATH --out evidence/bidi-alpha15
```
Alpha.14 is a useful negative control. The focused test measures actual glyph order, not just attributes, for initial/next/reset in Hebrew and English and checks serialized SVG label content, coordinates, direction and viewBox.

Baseline 2 SVG export passes; 6 counter assertions fail (3 actual Hebrew reversal, 3 English isolation coverage failures despite correct observed English digit order). Candidate 8/8 pass. The tested local Chromium version is 133.0.6943.0, not a current Chrome/Edge build, native Safari or a mobile browser. Native Safari/preview, Firefox, real mobile and independent visual checks on representative banks remain unresolved. Do not infer EDD release readiness.

## Guidelines
Use separately isolated LTR numeric counters and code/negative numbers inside Hebrew labels. Test both display and export; compare semantic values and bounding boxes as well as visible glyph order. Include Hebrew niqqud and 320/390 px mobile widths. A4 prints must preserve label visibility; compare PDF and SVG export separately, including native Safari. Verify adaptive dark mode on actual Safari rather than CSS preference emulation alone. Experimental browser features are advisory, not production requirements.
