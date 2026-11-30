---
version: 1
slug: "src-app-not-found-tsx"
primary_target: "src/app/not-found.tsx"
related_targets: []
---

# /not-found surface

Scope: the global App Router 404 page (`src/app/not-found.tsx`). Visitor mode: Operate — a wayfinding error state, not a marketing surface.

Audience/job/action: a user who followed a bad or stale link needs to understand that the path is wrong and get back to a known place. Proof/content: the attempted path, two exits (`/` and `/docs`), and the FormO wordmark. Constraints: inherit black/warm-paper inversion and zinc surfaces; WCAG AA; reduced-motion support; 320px parity.

Chosen direction: oversized 404 numerals as the only animated color field. A slow sweep across the deep golds sampled from the FormO colored brand mark runs behind a text clip; everything else stays zinc. Plain, non-joking copy. One authored motion moment. The small colored mark sits in the lower-right corner as a brand detail, not a watermark behind the headline.

Memorable moment: the numerals change hue continuously while the surrounding workspace stays quiet.

Unresolved: none.

## Direction contract

THESIS: A wrong turn should be unmistakable but calm. The category default is a generic centered error card with a small icon and a button; this page refuses that by making the 404 itself the artifact and the attempted path the evidence.

OWN-WORLD: Black canvas in dark mode, warm paper in light, zinc text and borders, FormO wordmark at top, General Sans display, JetBrains Mono for the attempted path. The only hue lives inside the clipped numerals.

STORY: The visitor sees the attempted path quoted back to them, understands the route does not exist, and leaves through home or docs.

FIRST VIEWPORT: Wordmark centered near the top; oversized 404 at roughly 6rem with a slow brand-gold sweep clipped to the glyphs; a plain sentence naming the problem; the attempted path in a mono chip; two text-styled exits, home primary and docs secondary, centered with generous space above the heading and tight groups below; the small colored brand mark in the lower-right corner.

FORM: Single centered column, chosen from the error-page family without a card container. seed: none (pinned) — "Full color animation" and "Home + docs, plain tone".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
