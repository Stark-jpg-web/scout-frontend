# Social discussions and sign-in overhaul — checkpoint 1

This draft is not the full feature release. Deploy the matching backend first only after integration review. The frontend relies on the new list review, thread and locator routes and canonical score responses. Old comments remain visible as roots; no content migration is required.

Implemented:
- Compact list rating and review composer, list-specific comment/reply threads, spoilers, deep links and shared rating cache updates.
- Bare @ suggestions and localized contextual mention labels.
- Shared account-input validation and signup wizard server-field mapping.
- Following shelf uses authenticated requests; public catalogue stays guest accessible.

Verification still required before release: real two-account browser scenarios, MongoDB transactions, old-data migration/index checks, mobile keyboard, Arabic and English in both themes. The authentication discrepancy is a code-level finding, not a confirmed reproduction of the live account's missing list.

Remaining scope: Google and Apple login/onboarding/linking; episode target and independent discussion/rating; comprehensive form audit; list reactions, targeted nested reply semantics, full mention notification context and privacy regression coverage. Continue this branch, not another PR.
