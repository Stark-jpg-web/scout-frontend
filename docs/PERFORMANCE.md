# Progressive performance and optimistic UI

- Shared follow summary shows requested/accepted status and adjusts visible counts immediately. Failed mutations roll back, show a localized failure notice and reconcile. Blocking and other sensitive account actions require server confirmation.
- Favorite, Watchlist and ratings already use optimistic library writes. Watched now uses the icon-only toggle and shared private watched cache. Reactions send desired state and patch their cached comment. In-page list note, remove and move operations patch the current list revision then reconcile. Existing chat/request and notification mechanisms remain.
- Routes and primary pending sections use responsive skeletons. Keep Arabic/English and RTL/LTR, both themes and profile accents in every future component. Respect reduced-motion preferences.
- Profile cards use lightweight media calls. Favorite-title queries only run for relevant owner tabs. Arabic details publish the first response before optional English fallback, requesting only missing optional bundles. Ratings reuse the same viewer-scoped first discussion query as the discussion pane.
- Mention input searches globally using a debounced, cancellable username query. Reply targeting inserts a handle and saves the target separately. The server resolves recipients and returns stable links.

- Signed-in Favorites and Watchlist pages fetch 24 card snapshots at a time, with server-side filters/sorts and independent loading. One shared compact membership query walks stable 500-row cursors; card actions do not guess a membership toggle while the initial membership read is pending. Guest behavior remains local.
- Pending review/reply previews show immediate feedback and hide spoiler content. A failed save keeps the draft and displays a failure notification. Confirmed canonical comments update the existing viewer cache before background reconciliation. New list entries show an immediate pending label until the server assigns durable identity.
- A collection membership test covers 1,201 distinct records over three pages. This is a mocked request regression, not a production benchmark.

Production measurements are described in the backend rollout document. Browser verification was attempted, but the available Chromium launcher lacked its executable; physical-device visual checks, live provider timings, and production route-by-route latency measurements remain unverified. Do not treat the test suite or successful build as proof of real-world latency.
