# Needs human review

Nothing here is blocking Phase 1. All of it must be checked before any real launch. Wording on the
site says: "Medical wording to be reviewed by a doctor or blood bank officer before any real launch."

## Doctor or blood bank officer

1. Donation interval (men 3 months, women 4 months) and the "later of calendar months or day count"
   rule. Primary NBTC text could not be opened (RESEARCH 1.1).
2. Age, haemoglobin, weight and pre-donation check limits as shown on the self-check.
3. Every temporary-wait example on the "reasons you may be asked to wait" section, especially where
   NBTC and WHO differ (tattoo, tooth extraction, after delivery).
4. Donation time ("about ten minutes"), after-care advice, red-cell and platelet shelf life.
5. All myth-and-fact entries marked `secondary` or whose nuance a doctor should confirm
   (diabetes/BP, immunity, exercise afterwards).
6. The ABO/Rh compatibility table (typed and tested in code, but it is medical content).

### Site items that rest on a secondary summary (the content test checks this list)

Each id is a `secondary` item in `src/content/awareness.ts`. The test fails if one is missing here.

- `check.interval`, `faq.often`: men 3 months / women 4 months. The Indian Red Cross page says 3 months for everyone.
- `wait.malaria`, `wait.dengue`, `wait.typhoid`, `wait.surgery`, `wait.transfusion`, `wait.vaccine`: waiting periods from the NBTC 2017 summary.
- `wait.dental`, `wait.tattoo`, `wait.pregnancy`, `myth.tattoo`: WHO and the NBTC summary disagree.

Also shown as `primary` but from the Indian Red Cross, WHO or foreign blood services (UK, Australia), so a doctor should confirm they match Indian practice: age 18 to 65, weight 45 kg (WHO says 50), haemoglobin about 12.5, donation time, aftercare, shelf life (35 days red cells, 7 days platelets, UK), blood pressure and medicines (Australian rules), sterile equipment.

## College / YRC

7. **Who is the data fiduciary and published contact** under DPDP for any real donor data; who
   handles deletion and access requests.
8. Whether YRC permits the credit "SSN YRC" and the description of the challenge in the submission.
9. Admin list (coordinators) and the real contact number shown to donors.
10. Approval to hold real data at all (pilot): until then the public site uses fictional data.

## Legal

11. Emblem look-alike check of the final mark and app icon (Geneva Conventions Act 1960 s.12).
12. Privacy notice and terms wording against the DPDP Rules (consent notice per purpose, withdrawal,
    erasure, breach notice). Not legal advice.

## Translation

13. Tamil strings (should-have), each reviewed by a native speaker. Logged here when produced.

## Added in Phase 5

14. Privacy page (`/privacy`): name a real privacy contact (it says "ask a coordinator" today), and
    decide who the data fiduciary is (college, YRC unit or student team). Not legal advice.
15. Any Google account may sign in (D-41). A coordinator or the college should confirm that is acceptable
    for a donor list, and who checks that a registrant is a real person.
