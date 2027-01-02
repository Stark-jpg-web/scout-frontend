# Scout social experience

Lists is now a top-level navigation page with My Lists, Public Lists, a followed
creator shelf and daily Spotlight. Custom lists are separate from Favorites,
Watchlist and Watched. Viewers receive only server-authorized lists and activity.
Watched is a reversible media-details action and private viewing history; TV
marks cover the whole show.

The inbox shows separate unread/request counts, user avatars and previews.
The first accepted chat opens automatically unless a link targets another chat
or the user explicitly returns to the inbox. Prefetch runs after the main site
loads; message sends use optimistic bubbles and individual retry states. Long
press or the message menu provides permitted edit/delete/report actions. Movie
backdrops are personal conversation themes; use the media picker to select one.
Search retrieves a bounded candidate window, normalizes spacing and common
typing errors, filters relevance, and sorts matches by popularity before title
similarity. Provider retrieval is bounded; rankings cannot cover undiscovered
catalogue results.

## Release checklist (deferred at owner's request)
- Run final production build, lint and frontend tests.
- Verify real backend/Ably integration, two-account privacy and receipts,
  retries, request acceptance, report actions and offline catch-up.
- Exercise every new screen with Arabic/English, RTL/LTR, light/dark, keyboard,
  reduced motion and phone/tablet/desktop widths, especially 320px Arabic.
- Deploy matching backend first. Do not claim real-provider latency from mocked
  browser or unit checks.
