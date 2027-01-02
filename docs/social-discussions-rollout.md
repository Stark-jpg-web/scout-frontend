# Social discussions, provider sign-in and episode ratings

Deploy together with the corresponding backend PR. The frontend relies on the new list review/thread/reaction/locator routes, score response contract, episode endpoints and OAuth callback proxy.

- Compact list rating/review composer, paginated reply threads, targeted responses, spoilers, reactions, share links and viewer-scoped ratings.
- Episode cards show independently batched Scout scores. Direct episode pages use the same 1–10 picker and threaded discussion as whole shows, including reactions, reports and mentions. Back links preserve season selection; show-level discussion remains available. Episode scores appear in activity and never write the whole-title collection cache.
- Google and Apple sign-in controls appear only when enabled by the backend. New provider users complete the localized profile form; existing members explicitly link in Preferences. The frontend proxy permits only exact callback redirect paths. No provider secrets in frontend settings.
- Bare @ suggestions, Arabic/English handle and display-name search, list-aware eligibility, contextual notifications and a two-line notification identity.
- Account fields show localized validation; shared native-constraint handling provides inline feedback for legacy forms. Structured backend fields are mapped in signup/provider onboarding. Other forms still rely on their existing server-error handling where they do not return field mappings.

## Validation and release

Automated component and API tests use synthetic fixtures. The four Arabic/English × light/dark configurations are exercised by a JSDOM component matrix, not pixel-level browser screenshots. A real Chromium smoke test was attempted but the executable is missing in the execution host. Responsive, keyboard/mobile and real-provider visual acceptance remains required before merge.

Verify the same draft PRs with real staging users and provider configuration. No production data changed. Continue using this branch if further changes are needed.
