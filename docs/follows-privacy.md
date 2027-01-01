# Following, privacy and collection pages

Requires the paired scout-backend feat/follows-privacy branch and its Follow/Block indexes.

Profile Privacy includes follow approval, activity and ratings, favorites, watchlist, followers and following list visibility, follow notifications, incoming requests and unblock management. Followers and following counts obey the same visibility as their lists. Defaults remain public. Legacy Friends selections remain private and are labelled for explicit user choice.

Public profiles provide follow/request/cancel/unfollow and block/unblock actions, plus paginated followers/following dialogs. Signed-out visitors can sign in to follow. Removing a follower is available on the owner's followers list. Blocking removes both directions and requests; unblocking restores none. Public ratings and comments from blocked users are covered by a native reveal control identifying their username.

Profile collection previews show up to six saved titles each. See all opens /u/:username/favorites or /u/:username/watchlist. Full pages identify the owner, support movie/TV filters and pagination, and apply server-side collection privacy. Existing featured four-pick sections remain separate from saved collections.

Search now sorts retrieved candidates by descending provider popularity, with title similarity breaking ties. Typo and spacing candidate retrieval remains in place. This ordering covers the retrieved candidate set; it is not a guarantee of global provider catalogue order across all pages.

Tests cover access decisions, state transitions, blocked display, collection preview limits and popularity ordering. Database integration uses mocks locally and requires deployment validation. No group or newsfeed UI is included; relationships and permission helpers support those future features.
