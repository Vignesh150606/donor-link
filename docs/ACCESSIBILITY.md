# Accessibility and quality checks (Phase 5)

Run 2026-12-06 against the built site (`pnpm build`, then `vite preview`).

## Automated: axe-core, WCAG 2.0/2.1 A and AA rules

`e2e/a11y.spec.ts` runs `@axe-core/playwright` on these pages at a laptop width (1280) and a phone
width (375), and fails on any violation:

- `/` (home), `/demo`, `/privacy`
- `/app` and `/admin` (with the mocked API: signed-out, register form, donor home, coordinator screens)

Result: **no violations**. The spec also has a self-check that injects a known bad element and
confirms the checker reports it, so a pass means the checker is working.

Automated rules find roughly a third of real problems. They do not replace the manual list below.

## Lighthouse (mobile emulation, local preview, not the deployed URL)

| Page | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Home | 99 | 100 | 100 | 100 |
| Demo | 98 | 100 | 100 | 100 |
| Privacy | 98 | 100 | 100 | 100 |
| App | 98 | 100 | 100 | 100 |

Scores vary by machine and run.

Same four pages on the **deployed site** (2026-12-06, Lighthouse 12, default mobile settings), performance / accessibility / best practices / SEO:

| Page | Result |
|---|---|
| Home | 96 / 100 / 100 / 100 |
| Privacy | 99 / 100 / 100 / 100 |
| Demo | 96 / 100 / 100 / 100 |
| App (signed out) | 97 / 100 / 96 / 100 |

The 96 for best practices on the app page is most likely the expected 401 from `/api/me` when signed out, logged as a console error (not confirmed in the report).

## Built in

- Visible keyboard focus on every control; a "Skip to the content" link.
- Text and background colours chosen from `src/config/brand.ts`; axe checks contrast.
- Motion respects `prefers-reduced-motion`.
- Forms have labels and error text next to the field.
- Phone-width layout checked at 375 px by the same automated audit (tap-target size was not measured separately).
- No information is carried by colour alone (eligibility states have words).

## Not done (do these before claiming "accessible")

- [ ] Walk the whole flow with a screen reader (NVDA on Windows, TalkBack on Android, VoiceOver on iPhone).
- [ ] Walk the whole flow with the keyboard only, no mouse.
- [ ] Check at 200% browser zoom and with a large system font size on a phone.
- [ ] Check in Windows high-contrast mode.
- [ ] Tamil text and language tags are not built (cut in the plan), so nothing to check yet.
