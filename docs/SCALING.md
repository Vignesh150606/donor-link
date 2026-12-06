# Scaling: what breaks first, and what to change

DonorLink v1 is a campus prototype on free tiers. This file says where it stops working and what
the next step is. **Nothing here is built.** The seams exist (repository interfaces, `org_id`
columns, `NotificationSender`), but the extra machinery would be guesswork today.

Free-tier numbers were read on 2026-12-06 from Cloudflare's published limits (see PLAN.md section 4).
Check them again before relying on them.

## What v1 is sized for

500 registered donors, 10 requests a month, about 40 donors told per request, 5 coordinators.
Expected use is about 1% of the daily free quotas. The limits that matter are per call, not per day:

| Limit (free plan) | Value | How v1 stays inside it |
|---|---|---|
| CPU per Worker call | about 10 ms | Few queries per handler. Push is capped at 25 per call. |
| Subrequests per call | 50 | At most 25 pushes plus one batch of database writes. |
| D1 queries per call | 50 | Every handler groups writes with `db.batch()`. |
| D1 bound parameters | 100 per statement | Donor id lists are cut at 80. The test harness enforces this. |

## What breaks first

| Order | Piece | v1 | Breaks at about | Next step |
|---|---|---|---|---|
| 1 | Push fan-out | The coordinator's browser sends in chunks of up to 25 | 1,000 donors to tell (40 calls, the tab must stay open) | A queue with consumers, retries and idempotent sends |
| 2 | Push CPU | Encryption in each Worker call (D-36, never measured on the free plan) | Unknown. Measure first. | Move to the paid plan, or send fewer per call |
| 3 | Admin directory | Keyset pages of 30 rows, a few indexes | Search by free text over 10x the donors | A search index, and counters in `group_counts` instead of counting |
| 4 | D1 writes | One free database | A bulk import or camp day about 100x today's size | Paid plan, or another SQL database behind the repository interface |
| 5 | Worker requests | 100,000 a day | About 100x today's use | Paid plan, caching of admin reads |
| 6 | Google sign-in | Unverified app, 100 users (D-42) | The 101st user | Google's app verification, or the college's own Google Workspace |
| 7 | A second college | `org_id` on every table | The first request from another college | Per-college settings screen and a college-scoped admin list |

## Why these answers, not bigger ones now

- **No queue yet.** At 40 donors a request, a queue adds a service to run, monitor and explain, and
  saves nothing. The cut-over point is written down so it is a decision, not a surprise.
- **No second database.** The repository interface hides D1. Changing it later means writing one
  new adapter, not touching the rules in `src/domain/`.
- **No caching layer.** The expensive admin reads are bounded by paging. Caching adds stale data in
  a screen where the coordinator needs to see who has already said yes.

## What would not scale and is not a cost problem

- **The send rules need a person.** Who is eligible is computed fresh for every send. That is
  deliberate and cheap, and it should not be cached.
- **A real launch needs a real owner.** A college blood bank or YRC unit has to own the data, the
  coordinators and the privacy contact. See NEEDS_HUMAN_REVIEW.md.
