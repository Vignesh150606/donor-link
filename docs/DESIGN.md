# Design direction

Written 2026-12-06 (Phase 0). Tokens are proposals; contrast ratios below were computed, and fonts and
final values are confirmed in Phase 1. Name, tagline and colours live only in `src/config/brand.ts`.

## The idea

Blood is the one thing a campus can only get from itself. So the site is a **single thread**: a line
that starts at the hero, drops through every section of the awareness journey, and ends as the
"link" in the DonorLink mark. Everything else is quiet. The thread is the one memorable thing;
spend all the boldness there.

Tone: warm, plain, unhurried, never frightening. Editorial rather than app-like. Grade 8 English.

## Palette (named, with computed contrast)

| Token | Hex | Role |
|---|---|---|
| Paper | `#F3F5FA` | page background (cool off-white) |
| Paper deep | `#E5E9F3` | panels, form fields |
| Charcoal | `#1D2233` | text, footer background (14.49:1 on Paper) |
| Charcoal soft | `#4C546B` | secondary text (6.91:1 on Paper) |
| Ink | `#2A3590` | the one accent: links, primary buttons, the thread (9.58:1 on Paper; white on it 9.58:1) |
| Ink deep | `#1E2870` | hover/pressed (white on it 12.09:1) |
| Ink light | `#A9B4F5` | accent on dark backgrounds (7.93:1 on Charcoal) |
| Blood | `#B3213C` / deep `#8A1830` | the drop mark, the red cell and the notification dot only (6.02:1 on Paper). Never a button, link or large area |
| Plasma | `#F4B63F` / soft `#FCEBC0` | marigold highlights (Charcoal on soft: 13.38:1) |
| Saline | `#D8EBE6` | calm cool background for the self-check and explorer (Charcoal on it 12.75:1) |

Status chips always carry an icon and words, never colour alone:

| State | Text on chip | Contrast |
|---|---|---|
| Eligible | `#145238` on `#DDEFE5` | 7.65:1 |
| Cooling down until DD Mon | `#7A4700` on `#F8E7C4` | 6.31:1 |
| Unavailable until DD Mon | `#4F4945` on `#E7E2DC` | 6.88:1 |
| Never donated / awaiting confirmation | Charcoal outline on Paper | n/a |

Dark mode (could-have): same tokens remapped; Ink light `#A9B4F5` on Charcoal is 7.93:1.
Avoided on purpose: terracotta/clay accents, purple gradients, glossy red, drop shadows on every card.

## Type

| Role | Face | Notes |
|---|---|---|
| Display and headings | **Young Serif** (single weight) | sturdy, warm, slightly quirky; used large and left-aligned |
| Body, UI, admin | **Atkinson Hyperlegible Next** (400, 600, 700) | designed for legibility; tabular numerals for counts and dates |
| Tamil (should-have) | Noto Serif Tamil / Noto Sans Tamil | strings kept in one dictionary from day one so Tamil is a data task |

Both are open-licence (OFL) on Google Fonts. **UNVERIFIED until Phase 1:** exact availability and
subset sizes. Self-host the WOFF2 files (no third-party request, works offline, no IP leak to a font
service), `font-display: swap`, with a size-adjusted fallback to avoid layout shift. Fallbacks:
Source Serif 4 and Atkinson Hyperlegible, then system fonts.

Scale (fluid, ratio about 1.25): body 18 to 19 px, line-height 1.6 (sans) / 1.15 (display); lead 20 to
22; H3 26 to 30; H2 32 to 44; display 40 to 68. Body line length 60 to 68 characters. Text is
left-aligned and ragged-right everywhere; only single-line CTAs and the footer sign-off centre.
No all-caps labels, no tracked-out eyebrows, no "A . B . C" meta strings, no arrows on links.
Numbered markers only where the content is a real sequence: donation day, "how DonorLink works",
the request wizard.

## Space, shape, targets

- 4 px base: 4, 8, 12, 16, 24, 32, 48, 72, 112. Section padding `clamp(72px, 12vw, 144px)`.
- Radii by role (not one radius for everything): controls 12 px, panels 20 px, chips full pill,
  illustrations organic.
- Tap targets 44 px minimum; admin list rows 56 px. Focus ring: 3 px Charcoal with a 2 px Paper gap
  (visible on Crimson too).
- Mobile first at 375 px, then 768 and 1280. No horizontal scroll. Sticky header with section
  anchors and a persistent "Register" button.

## Illustration style: cut paper

Flat fills from the palette, no outlines, one offset second layer a few pixels away (like a
slightly misregistered print). Organic rounded corners. A single family of shapes that repeat:
drop, red cell (disc with a lighter dimple), platelet, white cell, plasma ripple, two hands passing
a drop, campus gate (an arch), phone with a notification dot, timeline stops. Inline SVG, hidden
from assistive tech when decorative, each tiny. **No needles, no blood bags with tubes, no gore, no
patients.**

## The one motion moment

The thread draws itself as you scroll (CSS scroll-driven animation, with an IntersectionObserver
fallback) and carries a small drop down the page. Nothing else animates on scroll except stat
counters, which count up once. No fade-and-slide on every section. Interactions animate only what
the person just did: opening an FAQ, turning a myth card, picking a blood group.
`prefers-reduced-motion`: the thread is fully drawn, counters show their final value, cards turn
instantly.

## Layout concept

```
mobile 375                                  desktop 1280
+--------------------------+                +-----------------------------------------------+
| DonorLink     [Register] | sticky         | DonorLink  Learn  Check  Myths  FAQ  [Register]|
+--------------------------+                +-----------------------------------------------+
|o                         |                |  o                                             |
||  India needs about      |                |  |   India needs about 14.6 million            |
||  14.6 million units of  |                |  |   units of blood a year.   [illustration:   |
||  blood a year. Roughly  |                |  |   Roughly one every        hands passing    |
||  one every two seconds. |                |  |   two seconds.             a drop]          |
||                         |                |  |   7 units needed since you opened this page |
||  7 units needed since   |                |  |   [Can I donate?] [Register as a donor]     |
||  you opened this page   |                |  |                                             |
||  [Can I donate?]        |                |  |   ~~ section: left gutter holds the thread, |
||  [Register as a donor]  |                |  |   text column 64ch, illustration right ~~   |
```

- The thread sits in the left gutter (not the centre), so text stays left-aligned and readable.
- Hero opens with the sourced need ("units"), a calm live counter and two honest CTAs. No gradient
  stat card.
- Blood group explorer: eight large touch targets in two rows; choosing one redraws the thread into
  a fork (who you can give to / receive from) with an accessible text list underneath.
- Myths: a statement set in the display face; tapping turns it over to the fact, source and a
  "Share on WhatsApp" button. Full width on mobile, two columns on desktop, filter as a segmented
  control. Not a 3-up grid of identical boxes.
- Donation day: a vertical timeline on the thread (a true sequence, so numbered).
- Admin: dense, one-handed. Primary actions sit in a bottom action bar; filters in a sheet;
  rows 56 px with chips; tabular numerals; no decoration.

## Home page outline (12 sections)

All static, no API calls. Sources render from `src/content/awareness.ts`. The thread runs through
every row. Sections are anchors in the sticky header.

| # | Section | Layout | Illustration | Interaction or motion |
|---|---|---|---|---|
| 1 | Hero | Left headline, text column 64ch, illustration right (below on mobile) | Two hands passing a drop | Need-clock counter ("units needed since you opened this page"); the thread starts here |
| 2 | Why it matters | Three or four stats as plain figures with a visible source line each, not boxed cards | None; one small plasma ripple | Counters count up once; footnote shows the arithmetic |
| 3 | Blood 101 | Four components as a horizontal strip (stacked on mobile), then ABO/Rh paragraphs | Red cell, white cell, platelet, plasma ripple | Tap a component for one line of detail (accessible disclosure) |
| 4 | Blood group explorer | Eight large group buttons; result list below | Thread forks into "can give to / can receive from" | Choosing a group redraws the fork; result is also plain text for screen readers |
| 5 | "Can I donate?" self-check | Saline panel: checklist left, date calculator right | None | Date + sex gives the next eligible date; nothing stored or sent |
| 6 | Donation day | Vertical timeline on the thread (a real sequence, numbered) | One small icon per stop (no needles) | Each stop reveals as the thread reaches it |
| 7 | Myths vs facts | Full-width statements in the display face, two columns on desktop, segmented filter | None | Tap turns the card to the fact, source and "Share on WhatsApp" |
| 8 | After you donate | Short checklist beside a "if you feel dizzy" panel | Glass of water, snack, chair | None |
| 9 | Who your blood helps | Five short, dignified paragraphs, no names or faces | Abstract shapes only | None |
| 10 | How DonorLink works on campus | Three steps (a real sequence) with the privacy promise beside them | Campus gate, phone with notification dot | Link to the demo |
| 11 | FAQ | Accordion, 10 or more questions | None | Native disclosure; height animates only on open |
| 12 | Final CTA and footer | Charcoal footer: Register, Try the demo, sources list with "last verified" dates, disclaimer, privacy, terms, review note | Mark only | The thread ends as the link in the mark |

## Emblem and legal guardrails (hard rules)

Geneva Conventions Act 1960 s.12 also bans look-alikes (see RESEARCH.md section 5). So:

1. **No plus or cross glyph in any colour anywhere** (buttons, icons, loaders, favicon, bullets).
   Use the word "Add"; use a drop-with-tick for "done".
2. **No white cross on red**, and no equal-armed red shape on white. Check the app icon and favicon at
   16 px for accidental crosses in negative space.
3. The mark is a **drop whose tail curls into two linked loops**, in Crimson.
4. The words "Red Cross" never appear in the product UI. A credit to "SSN YRC" is for YRC to approve.

## Accessibility

WCAG AA. Semantic headings, labelled controls, full keyboard use, visible focus, skip link, accessible
accordions, flip cards and explorer with screen-reader names for every state, decorative SVG hidden.
Touch targets 44 px. Reduced motion respected. Colour never the only signal.

## Copy rules

Sentence case. Name actions by what they do ("Send to 12 donors", "Mark donated"), and keep the same
word through the flow ("Send" then "Sent"). Errors say what happened and what to do, no apology, no
vagueness. Empty states say the next step. Privacy promise in one plain sentence. English first;
every string in one dictionary for later Tamil review.

## Phase 1 build review (screenshots in `docs/screenshots`)

Fixed after looking at the build at 375, 768 and 1280 px:
- Header overflowed by 2 px at 375 px: tightened padding.
- Headline reflowed when the display font loaded (CLS 0.11): preload + `font-display: block`
  (CLS now 0.001).
- Stat counters could stop mid-count if animation frames were throttled: a timer now lands on the
  sourced figure.

Known and accepted for now: the hero illustration (two sleeves and a drop) is simple; the explorer
leaves empty space on wide screens; no Tamil, dark mode, or share image yet.

Lighthouse (mobile, throttled, local build, 2026-12-06): Performance 100, Accessibility 100, Best
Practices 100, SEO 100; LCP 0.8 s, CLS 0.001, TBT 10 ms. Lab numbers on one machine.

## Self-review of this plan (what I changed)

- First hero idea was a big stat with a gradient. That is the default; replaced with the sourced
  units sentence plus a live "need clock", and the thread.
- Removed eyebrow labels and numbered sections everywhere except true sequences.
- Replaced a grid of identical myth cards with full-width turn-over statements.
- Dropped a "pulsing heartbeat line" motif: it is the cliche for anything medical, and it competes
  with the thread.
- Chose a crimson that reads blue-red rather than terracotta, and a straw "plasma" secondary taken
  from the subject, not from a trend palette.

## Phase 4 palette change (2026-12-06)

The owner's earlier project "Get it" looked too similar (crimson on warm off-white). DonorLink moved to **ink blue and marigold on cool paper**: fountain-pen ink and a highlighter, which suits a student project. Red is kept only for the drop, so the product is no longer red-led. That also helps the emblem rule: red on white is what the Red Cross emblem uses. Token names changed (`crimson` -> `ink`, new `blood`); every contrast above was computed on 2026-12-06. Status chip colours (green, amber, grey) are unchanged. Not checked: the palette against colour-blind simulation beyond the chips' icon-plus-words rule.
