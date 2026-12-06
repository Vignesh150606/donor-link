# Real-device test script (Phase 4)

Nothing about push on a real phone is verified until you fill in the "Result" column below.
I tested the encryption against the published RFC 8291 example, the Worker rules with a fake push
service, and the service worker and offline page in desktop Chrome. I have **not** received a push on any phone.

## Before you start (once)

1. A deployed HTTPS address (first deploy is at `https://donorlink.<your-subdomain>.workers.dev`, printed by `wrangler deploy`).
2. Google sign-in working: your OAuth client ID is set as the `GOOGLE_CLIENT_ID` secret, `ALLOWED_EMAIL_DOMAINS` is `*` (any Google account) or lists your domain, your email is in `ADMIN_EMAILS`, and `LIVE_MODE` in `wrangler.jsonc` is `"on"` (then deploy again).
3. VAPID keys are set as secrets (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`). See DEPLOY.md, "Web Push".
4. Two phones: one Android with Chrome, one iPhone on iOS 16.4 or later. Two Google accounts: one donor, one coordinator (admin).
   Use fictional data only for any name or number you type in public.

## Script (do each step on each phone)

| # | Step | Expected | Result (Android) | Result (iPhone) |
|---|---|---|---|---|
| 1 | Open the site address in the browser. | Home page loads in blue and marigold. | | |
| 2 | iPhone only: Share, then Add to Home Screen. Open DonorLink from the Home Screen icon. | Opens full screen with no browser bar. | n/a | |
| 3 | Android: browser menu, Install app (or the "Install the DonorLink app" button on `/app`). | App icon appears; opens full screen. | | n/a |
| 4 | Open `/app`, sign in with the donor account, register (tick "Send me notifications"). | Dashboard shows. | | |
| 5 | Tap "Turn on alerts on this phone", allow notifications. | Message says it is done; button changes to "Turn off alerts". | | |
| 6 | On a computer, sign in as coordinator at `/admin`, New request for the donor's group, select the donor, send. | Coordinator sees "sent". | | |
| 7 | Lock the phone. Wait up to 1 minute. | Notification **"Blood request: tap to view"**. Nothing else on the lock screen (no group, place or name). | | |
| 8 | Tap the notification. | App opens at `/app` and the request is listed. | | |
| 9 | Coordinator: close the request. | **No** notification (by design). Open the app: "Request closed" is in the list. | | |
| 10 | Coordinator: record a donation for the donor. | **No** notification (the donor is cooling down). Open the app: "Thank you for donating" is in the list. | | |
| 11 | Phone: turn airplane mode on, open the app from the icon. | "You are offline" page, no crash. | | |
| 12 | Phone: turn on airplane mode, then off. Open `/app`. | Page loads normally again. | | |
| 13 | Donor: untick "Send me notifications". Coordinator sends another request. | No notification on the phone; the request is only in the inbox. | | |
| 14 | Donor: "Delete my data". | Signed out. Coordinator sends nothing to them (they are gone). | | |

## What to write back to me

- For every row: Pass, Fail, or "did not try", and the phone model and OS version.
- Anything on a lock screen that shows more than the fixed words (that is a hard-rule failure).
- How long step 7 took.

## Decision this decides (DISCREPANCIES D-09)

- If iPhone step 7 **passes**: the claim "works on iPhone when added to the Home Screen" may be made, with the iOS version tested.
- If iPhone step 7 **fails**: the default stays "inbox only on iPhone" and I switch to the payload-less fallback (a single neutral line) only if you want to retry.
