# Awareness claims and their sources

Ledger for `src/content/awareness.ts`. Written 2026-12-06. **Nothing in this file may be shown on the
site unless its status is `primary` or `derived`.** (The Phase 1 content test enforces this.)

Status values: `primary` (official page read, text matches) · `derived` (arithmetic on a primary
figure, formula shown) · `secondary` (only a summary by someone else; needs `reviewNote` and a
doctor's review) · `unverified` (no source read; **do not publish**) · `drop` (recommend removing).

Hierarchy of sources to prefer: NBTC, MoHFW, NACO, CDSCO, WHO, Red Cross movement bodies, transfusion
medicine departments.

## Phase 1 resolution (2026-12-06)

This file is the Phase 0 plan of what to check. **The source of truth is now
`src/content/awareness.ts`**; the build fails if it breaks the rules above. What changed:

- Read this session: WHO fact sheet and WHO "who can give blood", WHO India, Indian Red Cross
  (donor criteria, blood services), NHS Blood and Transplant (types, components, what's in your
  blood, day, after, cancer, sickle cell), Australian Red Cross Lifeblood (making a donation, on the
  day, aftercare, myth-busting, platelets). NBTC, NACO, MoHFW, e-RaktKosh were unreachable; US Red
  Cross returned 403.
- Now `primary`: S1, S3 (`derived`), S6/S7/S8 data used as "rates", B1 to B4 components, B1 split,
  shelf life (UK), donation time (5 to 10 minutes), age/weight/haemoglobin (IRCS), aftercare, all
  myths except tattoo, voluntary unpaid, safe equipment.
- Still `secondary` (and in NEEDS_HUMAN_REVIEW): men/women interval, waiting periods, tattoo wait.
- Dropped for lack of a source: S4, S5, "up to three lives", lab-made blood, vegetarians, diabetes,
  immunity, thalassaemia, "stop at any time". See DISCREPANCIES D-19.
- Corrected: the donation takes "about 5 to 10 minutes" (NHSBT), not "8 to 10"; the whole visit
  is about an hour (Lifeblood). Red cells keep 35 days, platelets 7 days (NHSBT, UK).

## A. Statistics (the "Why it matters" cards and the hero)

| ID | Claim as it would appear | Status | Source / target | Notes |
|---|---|---|---|---|
| S1 | India needs about 14.6 million units of blood a year | `primary` | WHO India, https://www.who.int/india/health-topics/blood-products (read 2026-12-06, says "approximately 14.6 million units"; page cites no source) | Provenance is disputed: Newslaundry (2026-03-02) says it "possibly" comes from a 2018 NBTC-commissioned estimate and may undercount. Say "an estimate". |
| S2 | India collected about 14.6 million units in 2024-25 | `secondary` | Rajya Sabha reply 2025-08-19 (annex AU2995) as reported by Newslaundry and ORF; reply itself not read | Do not use to claim a shortage. The government's own figures put supply near the estimate; critics dispute it. Candidate to drop. |
| S3 | Roughly one unit of blood every two seconds | `derived` | S1 / 31,557,600 s per year = 0.463 units/s = one every 2.16 s | **Units, not people.** One patient can need several units. Formula shown in a footnote. |
| S4 | About 1 in 3 people will need blood in their lifetime | `drop` | No primary source found. Searched WHO pages; US Red Cross page returned 403. The line is a US-origin claim. | Not used. |
| S5 | Most young Indians have never donated | `drop` | No figure found | Not used. Replace with S6/S7 if a card is needed. |
| S6 | About 120 million blood donations are collected worldwide each year | `primary` | WHO fact sheet "Blood safety and availability", dated 2026-06-12, https://www.who.int/news-room/fact-sheets/detail/blood-safety-and-availability | WHO page has an internal inconsistency (10.7 vs 11.6 million) in a different figure: avoid that one. |
| S7 | High-income countries collect up to seven times more blood per person than low-income countries | `primary` | WHO India page (above); WHO fact sheet gives 28.9 vs 4.5 donations per 1,000 people | |
| S8 | 80 countries get over 90% of their blood from voluntary, unpaid donors | `primary` | WHO fact sheet (above) | |

## B. Blood 101

| ID | Claim | Status | Source / target | Notes |
|---|---|---|---|---|
| B1 | Blood is split into red cells, platelets and plasma; one donation can meet the needs of more than one patient | `primary` | WHO fact sheet (above): components "can meet the needs of more than one patient" | **"Up to three lives" is not on any page read.** Use WHO's wording. |
| B2 | What red cells, white cells, platelets, plasma do | `unverified` | Target: WHO / NHS Blood and Transplant "what's in blood" pages | Textbook content; cite before use. |
| B3 | ABO and Rh in plain language; O- is the universal red-cell donor; AB+ the universal recipient | `unverified` | Target: WHO / NHSBT / NBTC patient information | The compatibility table in code is typed and tested, and cross-checked against two sources in Phase 1. |
| B4 | Blood cannot be made in a lab | `unverified` | Target: WHO, plus a note on experimental lab-grown red cells | Say "cannot yet be manufactured for routine use". Nuanced. |
| B5 | Red cells last about 35 to 42 days; platelets about 5 days | `unverified` | Target: NBTC / Drugs and Cosmetics Rules storage table; WHO TRS 1004 Annex 3 | UK dataset shows red cells 28-49 days depending on processing, so give a range. Not read from an official page. |

## C. Who can donate (Self-check and "reasons you may be asked to wait")

| ID | Claim | Status | Source / target | Notes |
|---|---|---|---|---|
| E1 | Age 18 to 65; first-time donors up to 60 | `secondary` | AFMC Pune slides of NBTC 2017 guideline; WHO "18-65" | NBTC primary text unreachable. |
| E2 | Men 3 months / women 4 months between whole-blood donations | `secondary` | Same slides | See RESEARCH 1.3. Needs `reviewNote`. |
| E3 | Weight: 45 kg (350 ml), above 55 kg (450 ml); many blood banks use 50 kg | `secondary` | Slides; **WHO says 50 kg** | Disagreement shown on page. |
| E4 | Haemoglobin 12.5 g/dL | `secondary` | Slides; **WHO 12.0 F / 13.0 M** | Disagreement shown on page. |
| E5 | Examples of temporary waits (malaria 3 months, dengue/chikungunya 6, typhoid 12, major surgery 12, minor 6, transfusion 12, tooth extraction, vaccines, pregnancy, delivery, breastfeeding) | `secondary` | Slides | **Tooth extraction 6 months vs WHO 24 h (minor); tattoo 12 vs 6 months; delivery 12 vs 9 months.** Always "ask the blood bank doctor". |

## D. Donation day and after

| ID | Claim | Status | Source / target | Notes |
|---|---|---|---|---|
| D1 | Steps: registration, questionnaire, mini health check, donation, rest and refreshments | `unverified` | Target: NBTC donor information; NHSBT "what happens" | |
| D2 | Health check covers haemoglobin, blood pressure, pulse, temperature, weight | `secondary` | Slides (pre-screen list) | |
| D3 | The donation itself takes about 8 to 10 minutes | `unverified` | Target: NBTC / NHSBT | No source read. If unsourced, say "usually about ten minutes" only after verifying. |
| D4 | A donation is 350 or 450 ml | `secondary` | Slides; WHO says 350 ml +/-10% in some countries | |
| D5 | You can say no or stop at any time | `unverified` | Target: WHO voluntary-donation principles | |
| D6 | After care: fluids, a snack, rest, avoid heavy exercise that day, what to do if dizzy | `unverified` | Target: NBTC post-donation advice; NHSBT | |

## E. Who blood helps

| ID | Claim | Status | Source / target |
|---|---|---|---|
| H1 | Surgery, accidents, childbirth complications, cancer treatment, thalassaemia and other conditions needing regular transfusion | `unverified` | Target: WHO blood-transfusion key facts; NBTC; Thalassemics India. No identifiable patients, no photos. |

## F. Myths and facts (12 or more; every item `unverified` until Phase 1 reads its source)

For each: the myth, the honest nuance to state, the source to read.

| ID | Myth | Honest nuance | Target source |
|---|---|---|---|
| M1 | Donating makes you weak | Most healthy donors feel fine; the body replaces the fluid in hours to days and red cells over weeks; rest and drink water | NBTC / NHSBT |
| M2 | It hurts a lot | A brief pinch; some people feel dizzy; you can stop | NHSBT |
| M3 | You can catch an infection | New sterile single-use equipment for each donor | WHO / NBTC |
| M4 | Women can't donate | They can, if they meet the weight and haemoglobin limits; interval is longer | NBTC |
| M5 | Vegetarians can't donate | Diet type does not matter; haemoglobin does; iron-rich foods help | NBTC / NHSBT |
| M6 | My group is common, so it isn't needed | All groups are needed; common groups are used most | WHO / NHSBT |
| M7 | Tattoos mean you can never donate | A wait applies (12 months NBTC, 6 months WHO); not forever | NBTC / WHO |
| M8 | Diabetes or high blood pressure rule you out | Depends on control and treatment; the doctor decides | NBTC |
| M9 | Donating lowers immunity | No lasting effect on immunity for healthy donors | NHSBT / peer-reviewed review |
| M10 | You can't exercise or work afterwards | Light activity is fine; avoid heavy exertion that day | NBTC / NHSBT |
| M11 | Blood can be made in a lab | Not yet at scale | WHO / NHSBT |
| M12 | One donation is too little to matter | One donation can help more than one patient (B1) | WHO |
| M13 | Donors get paid | No: donation is voluntary and unpaid in India's system (WHO India: "voluntary, non-remunerated") | WHO India |

## G. FAQ and privacy copy

"Will I be paid?" is `primary` via WHO India (voluntary, non-remunerated). "Is it safe?", "How often?",
"Needle fear", "Medication" reuse the items above; medication is always "ask the doctor".

## H. Disagreements to show or avoid (never silently pick one)

| Topic | Source A | Source B | Wording used |
|---|---|---|---|
| Minimum weight | NBTC slides 45 kg (350 ml), above 55 kg (450 ml) | WHO 50 kg | "45 to 50 kg depending on the blood bank" and "the blood bank decides" |
| Haemoglobin | NBTC slides 12.5 both sexes | WHO 12.0 F / 13.0 M | "about 12.5 g/dL at most Indian blood banks" |
| Tattoo wait | 12 months | 6 months | "6 to 12 months; ask the doctor" |
| Tooth extraction wait | 6 months | 24 h (minor) / 1 month (major) | "from a day to months, depending on the work" |
| After delivery | 12 months | 9 months + 3 after weaning | "at least 9 to 12 months; ask the doctor" |
| India requirement | 14.6 million units (WHO India) | disputed provenance | "an estimate of about 14.6 million units" |

## Phase 1 to-do for this file

Read a primary page for every `unverified` row, move it to `primary`, `secondary` (with review note)
or `drop`. Anything left `unverified` is cut from the site.
