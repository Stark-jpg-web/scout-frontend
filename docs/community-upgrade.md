# Community upgrade

The community and social APIs are merged in scout-backend main. This frontend follow-up uses the existing /api/v1/community endpoints and requires no new backend deployment.

## Notifications

The first transport is authenticated polling every 15 seconds while the tab is visible, with refresh on reconnect/focus. MongoDB stores notification history and seen/read timestamps. Arrival can take roughly 15 seconds plus network time. Socket.IO and closed-browser push are not included in this release. A private WebSocket service can later invalidate these queries.

The bell shows unread count. New items keep their New status while the panel is open. Only rows that enter the dialog viewport are marked Seen when it closes; offscreen rows stay New. Failed Seen updates are retried on the next close. Failed Read updates restore the previous state so the reader can retry. Polling continues with the panel open and on older pages. Read requires opening it or explicitly marking it read. Replies, reactions, new reports for staff and report-based removals create notifications. Reactions are grouped by actor/comment. Toasts are dismissible, placed right in English and left in Arabic, with best-effort cross-tab deduplication and a five-second duration paused while hovered or focused. Toasts use the black-hole icon and appear in the active native-dialog layer when necessary. Library feedback uses the same layer and direction handling, with its existing eight-second undo interval.

## Reports

The report queue accepts moderators, admins and owners. Account management remains restricted to admins/owners. Each distinct comment/reply deleted following another user's report adds one to its author's private reportedDeletionCount. Repeated reports/actions do not add to the count. Old deletions cannot be backfilled reliably. Reports and audits retain history.

## Covers

The supplied artwork is public/covers/scout-black-hole.webp, optimized for display. It is selectable in the profile dialog and displayed using contain to preserve the complete artwork. Other covers retain provider images. Larger display does not create image detail. Apply it to an existing account after deployment using the backend script or the signed-in profile picker. The live @stark profile was verified with this artwork on 2027-01-01. Keep account changes in the authenticated picker or trusted operator script; health/readiness checks remain read-only.

## Search

Search normalizes Latin and Arabic text, explores word boundaries, retrieves up to six query variants when the initial result is weak, merges by TMDB ID, and orders retrieved candidates by popularity first, using title similarity to break ties. Spacing alternatives are also checked for compact-only matches such as “Lala land”. Cancellation propagates and optional variant failures preserve main results. Pagination follows the original query. Fuzzy ranking can only rank retrieved candidates, so arbitrary typos in obscure titles are not guaranteed. An indexed catalogue or fuzzy search provider is a possible future step.

## Verification

Automated component, matching and API tests accompany this release. Database tests use mocks. Real replica-set concurrency, unique-index creation, and authenticated production interactions require deployment verification. TMDB tests use placeholder configuration. Deep links scroll to and focus only the targeted comment or reply, then fade its highlight over 1.5 seconds without re-scrolling on background refresh. Reduced-motion preferences shorten the animation. Always verify Arabic/English, RTL/LTR, and light/dark modes for interface changes.

The 2027-01-01 follow-up passed 110 frontend tests, frontend lint and production build, and the unchanged backend passed 54 tests. Chromium checks with mocked APIs passed all 12 English/Arabic × light/dark × 360/768/1280px combinations, including viewport-based Seen receipts, native-dialog toast visibility, RTL placement, and targeted reply focus/fade.
