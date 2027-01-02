# Activate Scout messaging

The frontend connects directly to Ably's managed SSE endpoint. The existing backend saves messages in MongoDB and publishes a content-free inbox-change event. It issues five-minute subscribe-only JWTs for each authenticated user's private channel. The browser never receives the API key.

## The operator's remaining setup

1. Create an Ably app and a server API key with publish and subscribe capabilities scoped to `scout:inbox:*`.
2. Add the complete `key-name:key-secret` value as **ABLY_API_KEY** to the **scout-backend** project's Vercel environment variables. Apply it to the production environment, and separately to preview environments if wanted. Keep the value out of frontend VITE variables and repository files.
3. Redeploy the backend after saving the variable. No additional provider configuration is required in the frontend. Existing Vercel-to-backend API proxy settings remain in use.
4. Sign in with two accounts. Send from a profile, approve the request from the second account's Messages → Requests screen, then exchange messages while browsing different Scout pages. Confirm unread badges and popups arrive and that reopening Scout retrieves messages sent while disconnected.

The existing MongoDB deployment must support transactions, as already required for Scout's follow/block operations. Message, conversation and outbox indexes are created by Mongoose initialization and are also included in scripts/community-indexes.js for operator inspection. The key is the only new environment variable.

## Runtime behavior

- Everyone is the default message preference. Mutual follows create accepted threads. Other allowed senders get one request message until acceptance. Mutual-only and Nobody preferences apply to incoming sends, including existing threads. Blocking rejects subsequent sends in both directions.
- Persisted messages have a unique sender/retry ID and per-thread sequence. Requests and receipts are serialized in MongoDB transactions. Read and delivered cursors only advance. Moderators can access reported message text through the existing report queue. Deleted messages do not increment the comment-specific deletion counter.
- SSE events carry no chat content. A disconnected or expired browser token cannot read message data through Ably. Authoritative content and authorization stay in Scout's API. Historical messages remain available to their participants after blocking, with a blocked composer.
- Browser tabs share the stream with Web Locks and BroadcastChannel where available. An active tab can temporarily open its own connection if the leader is suspended. Unsupported browsers use one connection per signed-in tab.
- Tokens renew before expiry. The stream reconnects with bounded backoff and a replay cursor. Missed publications remain in a MongoDB outbox. Visible tabs reconcile every 30 seconds as a safety path. This fallback does not meet the five-second live-delivery target during an outage.
- The live-delivery target is 99% under five seconds for connected clients. It needs measurement with a configured Ably account and real networks. Provider quotas, browser suspension and outages affect delivery. Ably usage is shared with any other features using that account. Full message history stays in MongoDB.

## Free-plan usage

Ably's documentation checked on 2027-01-02 lists 500 monthly active users, 500 concurrent connections, 500 concurrent channels and 6 million messages/month. All signed-in users connected across Scout count toward the monthly-user allowance, including people who do not open chat. Multiple devices and fallback tab streams consume connections. Ably counts publication and delivery separately. Verify current limits in the Ably dashboard before launch. Vercel and MongoDB retain their own usage limits.

## Checks

Run `npm test`, `npm run lint` and `npm run build` in scout-frontend, and `npm test` in scout-backend. Backend `tests/messaging-mongo.js` accepts MESSAGING_TEST_DATABASE pointing only to an isolated localhost MongoDB replica set and creates/drops its own random test database. Use it to validate concurrent retries, sends, receipts, privacy and moderation. Unit tests use a fake Ably key and mocked HTTP and do not verify the provider account or real delivery latency.

Provider documentation

- https://ably.com/docs/protocols/sse
- https://ably.com/docs/auth/token/jwt
- https://ably.com/docs/platform/pricing/free
