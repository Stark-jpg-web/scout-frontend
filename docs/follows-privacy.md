# Following, privacy and collection pages

Requires the paired scout-backend feat/follows-privacy branch and its Follow/Block indexes.

Profile Privacy includes follow approval, activity and ratings, favorites, watchlist, followers and following list visibility, follow notifications, incoming requests and unblock management. Followers and following counts obey the same visibility as their lists. Favorites and watchlist default to private for new accounts; explicit existing preferences are retained. Friends means mutual accepted follows.

Public profiles provide follow/request/cancel/unfollow and block/unblock actions, plus paginated followers/following dialogs. Signed-out visitors can sign in to follow. Removing a follower is available on the owner's followers list. Blocking removes both directions and requests; unblocking restores none. Public ratings and comments from blocked users are covered by a native reveal control identifying their username.

Profile collection previews show up to six saved titles each. See all opens /u/:username/favorites or /u/:username/watchlist. Full pages identify the owner, support movie/TV filters and pagination, and apply server-side collection privacy. Existing featured four-pick sections remain separate from saved collections.

Search now sorts retrieved candidates by descending provider popularity, with title similarity breaking ties. Typo and spacing candidate retrieval remains in place. This ordering covers the retrieved candidate set; it is not a guarantee of global provider catalogue order across all pages.

Tests cover access decisions, state transitions, blocked display, collection preview limits and popularity ordering. Database integration uses mocks locally and requires deployment validation. No group or newsfeed UI is included; relationships and permission helpers support those future features.
## Profile collections and rated movies update

Activity has a paginated Rated movies subsection, with ratings and dates, independent of the recent-activity limit. Public profiles also offer rated movies subject to activity privacy. Favorites and watchlist previews open the complete paginated collection pages.

Privacy and Preferences both offer Public, Accepted followers, Friends (mutual follows), and Only me for activity, favorites and watchlist. Friends requires both follow directions to be accepted. Blocking, unfollowing and privacy changes refresh the relevant profile data. New or missing favorites/watchlist preferences default to private; explicit existing choices are kept.

Viewer-dependent reads wait for session resolution, use viewer-scoped cache keys and cancellation signals, and clear on identity changes. Public profile responses exclude raw private library documents. The privacy page explains sharing and mutual follows.

Deploy the backend update before this frontend. Automated tests were skipped at the user's request.

### Rated shows and poster cards

Activity ratings now have a theme-colored Movies / Shows segmented switch, paginated independently by type. Cards show the poster, title, saved score, rating date, and the owner's posted comment when present. Spoiler comments require explicit reveal, with a link to the original discussion. Layout adapts from three columns to two and one on narrow screens; switching resets pagination. Uses existing activity visibility and viewer-scoped caching. Tests skipped per user instruction.
