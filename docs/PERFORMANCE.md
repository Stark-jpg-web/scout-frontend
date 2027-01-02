# Progressive performance and optimistic UI

- Shared follow summary shows requested/accepted status and adjusts visible counts immediately. Failed mutations roll back, show a localized failure notice and reconcile. Blocking and other sensitive account actions require server confirmation.
- Favorite, Watchlist and ratings already use optimistic library writes. Watched now uses the icon-only toggle and shared private watched cache. Reactions send desired state and patch their cached comment. In-page list note, remove and move operations patch the current list revision then reconcile. Existing chat/request and notification mechanisms remain.
- Routes and primary pending sections use responsive skeletons. Keep Arabic/English and RTL/LTR, both themes and profile accents in every future component. Respect reduced-motion preferences.
- Profile cards use lightweight media calls. Favorite-title queries only run for relevant owner tabs. Arabic details publish the first response before optional English fallback, requesting only missing optional bundles. Ratings reuse the same viewer-scoped first discussion query as the discussion pane.
- Mention input searches globally using a debounced, cancellable username query. Reply targeting inserts a handle and saves the target separately. The server resolves recipients and returns stable links.

Production measurement and remaining optimization tasks are described in the backend performance rollout document. Verify mobile layouts, theme and RTL on real devices before production merge. Full route-by-route benchmarks, scalable library pagination, and optimistic drafts for all applicable writes remain follow-up work.
