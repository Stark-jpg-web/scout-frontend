# Community upgrade

Deploy the matching scout-backend branch before this frontend. The API additions live under /api/v1/community. Scout has two independent repositories, so this release requires a backend PR and a frontend PR.

## Notifications

The first transport is authenticated polling every 15 seconds while the tab is visible, with refresh on reconnect/focus. MongoDB stores notification history and seen/read timestamps. Arrival can take roughly 15 seconds plus network time. Socket.IO and closed-browser push are not included in this release. A private WebSocket service can later invalidate these queries.

The bell shows unread count. An item becomes seen when visible in the open panel. Read requires opening it or explicitly marking it read. Replies, reactions, new reports for staff and report-based removals create notifications. Reactions are grouped by actor/comment. Toasts are dismissible, placed right in English and left in Arabic, with best-effort cross-tab deduplication and a seven-second duration.

## Reports

The report queue accepts moderators, admins and owners. Account management remains restricted to admins/owners. Each distinct comment/reply deleted following another user's report adds one to its author's private reportedDeletionCount. Repeated reports/actions do not add to the count. Old deletions cannot be backfilled reliably. Reports and audits retain history.

## Covers

The supplied artwork is public/covers/scout-black-hole.webp, copied without recompression. It is selectable in the profile dialog and displayed using contain to preserve the complete artwork. Other covers retain provider images. Larger display does not create image detail. Apply it to an existing account after deployment using the backend script or the signed-in profile picker. No production account was changed during development.

## Search

Search normalizes Latin and Arabic text, explores word boundaries, retrieves up to six query variants when the initial result is weak, merges by TMDB ID, and ranks similarity before a capped popularity boost. Strong matches make one request. Cancellation propagates and optional variant failures preserve main results. Pagination follows the original query. Fuzzy ranking can only rank retrieved candidates, so arbitrary typos in obscure titles are not guaranteed. An indexed catalogue or fuzzy search provider is a possible future step.

## Verification

Automated component, matching and API tests accompany this release. Production database credentials and account sessions were unavailable. Test transactions and the account update in staging. TMDB tests use placeholder configuration.
