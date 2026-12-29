# MedLoop — Compliance-Aware Design Notes

MedLoop treats compliance as a product requirement. This document records the safeguards implemented in the codebase, the areas that require regulatory and legal review before a real launch, and the deliberate product limits.

> **Demo disclaimer.** The default configuration runs with `medloop.demo-mode=true`. All pharmacies, collection partners, delivery partners, products, disposal facilities and certificates are simulated, prefixed "Demo" and flagged `demo=true` in the API and UI. Nothing in demo mode represents a real licence, real availability or a real disposal outcome.

## Product invariants enforced in code

| Principle | Where it is enforced | Covered by test |
| --- | --- | --- |
| No peer-to-peer resale, donation, exchange or redistribution of household-returned medicines | No listing/transfer endpoint exists for household medicines; `medicines` are readable only by household members; handed-over items are flagged `handedOver` and leave cabinet listings; nothing writes returned items into `pharmacyProducts` | `CollectionLifecycleTests.scenario6_…` |
| Only verified, licensed pharmacies can fulfil orders | `PharmacyService.isSellable()` requires `VERIFIED` + unexpired licence; public discovery/search filter by it; `OrderService.create` calls `requireSellablePharmacy`; suspension takes effect immediately | `PharmacyOrderTests.scenario3_…` |
| Verification is an explicit, audited admin action — never self-assigned | Registration always creates `CONSUMER` only; partner roles/profiles are seeded or provisioned by operations; `AdminController.verifyPartner` is `@PreAuthorize` admin-only and writes an audit log entry; changing licence details resets status to `PENDING` | `AccessControlTests` |
| Prescription requirements cannot be bypassed | Prescription-required flag is derived from server-side `pharmacyProducts`; orders containing such items start `AWAITING_PRESCRIPTION_REVIEW`; payment is rejected with `422 PRESCRIPTION_REQUIRED` until a `PHARMACIST` linked to the ordering pharmacy approves; clarification requests keep the gate closed; only the linked pharmacist can review | `PharmacyOrderTests.scenario4_…` |
| Prescription documents are private | Files stored via `FileStorage` outside web roots with generated keys; no public URL; streaming requires owner, the pharmacy's reviewing pharmacist, or admin; responses use `Cache-Control: no-store, private`; metadata DTO never exposes the storage key; file views are audited | `AccessControlTests.scenario10_…` |
| Collection is never conflated with disposal | Collection requests cannot jump states: `verify-outcome` requires `RECEIVED_AT_FACILITY` and an operations/super admin; only then is a `disposalOutcomes` record written, the outcome embedded, and reward points awarded (once); consumers and partners receive `403` | `CollectionLifecycleTests.scenario5_…` |
| Collection eligibility is location- and category-configurable, and never promised without a partner | `disposalRules` + `complianceConfig` (`collectionEnabled`, `collectionEnabledStates`); unsupported states are refused (`422 REGION_NOT_SUPPORTED`); no verified partner for a state → request waits in `PENDING_PARTNER` with `partner = null`; controlled medicines excluded, damaged packs excluded by default | `CollectionLifecycleTests.eligibilityRules…`, `…withoutAnAuthorisedPartner…` |
| OCR never invents expiry dates or ingredients | `ScanService` drops fields below 0.75 confidence, discards unparseable dates, adds a warning when expiry is missing, leaves the field empty; confirmation is an explicit user action; scan records are never auto-committed | `ScannerTests` |
| Rewards reward responsibility, not purchases | `RewardsService.award` is only called for: household audit (once per household per calendar month, write access required), verified collection outcome (once per collection), education completion (once per article) and campaign participation; orders/payments never call `award`; ledger unique index `(userId, reference, type)` prevents duplicates | `PharmacyOrderTests.scenario4_…` (no points for orders), `CollectionLifecycleTests.scenario5_and_8_…` |
| Payment and collection callbacks are idempotent | `paymentEvents.eventId` unique, `payments.idempotencyKey` unique, `collectionEvents.dedupeKey` unique, order state checks; signature verification (HMAC-SHA256) for webhooks | `PharmacyOrderTests.scenario7_…`, `CollectionLifecycleTests.scenario5_and_8_…` |
| Household records are isolated | Every medicine/household/collection/order/analytics read checks membership or ownership (`HouseholdService.requireMembership`, `OrderService.requireViewAccess`, …); VIEWER role cannot mutate | `AccessControlTests.scenario1_…` |
| Demo data is labelled | All seeders set `demo = true`, names include "Demo"; UI renders `Demo data`/`Demo preview` badges, a demo banner from `GET /public/config`, and labels on OCR results, payments ("demo payment provider"), partner portals and marketplace | UI + API smoke tests |

## Regulatory review areas (before real launch)

These require qualified legal/regulatory review and are **not** claimed as certified:

1. **Drugs and Cosmetics Act, 1940 and Drugs Rules, 1945** — pharmacy licensing (Form 20B/21B retail sale licences), prescription-only medicine categories (Schedule H, H1, X), record-keeping for dispensing, and e-pharmacy conditions. The platform provides verification workflows, prescription review gates and stock/catalogue structures; actual dispensing obligations remain with the licensed pharmacy partner.
2. **Bio-Medical Waste Management Rules, 2016 (as amended)** — applicability to collected household medicines, authorised collection/transport/disposal channels, and documentation (certificate references). `disposalRules` and `disposalOutcomes` capture rules and verified facility outcomes; real facility authorisations must be validated during partner onboarding.
3. **Data protection and privacy** — India's Digital Personal Data Protection Act, 2023 (notice, consent, purpose limitation, data-principal rights, breach handling) and the DPDP Rules as notified. The app implements explicit consent records for family sharing, configurable notification preferences, private prescription storage, and minimal collection of personal data. A formal privacy notice, grievance officer and retention schedule must be finalised before launch.
4. **State drug-control and local collection rules** — `complianceConfig` (enabled states) and `disposalRules` make these configurable; each state's rules need review before `collectionEnabledStates` or pharmacy operations are enabled there.
5. **Rewards and consumer protection** — any reward involving medicine purchases requires legal review and is therefore excluded by design. The demo catalogue contains only non-medicine benefits and is labelled demo.
6. **Payments** — the mock provider does not process real money. A production Razorpay (or equivalent) adapter must be implemented behind `PaymentProvider`, with PCI scope review and verified webhook signatures.
7. **Messaging** — OTP/SMS/WhatsApp/email providers are behind interfaces (`SmsProvider`, `EmailProvider`) and currently log-only. Production providers must follow TRAI DLT and WhatsApp Business policy requirements.
8. **Knowledge centre content** — seeded articles are marked `expertReviewed = false` and `demo = true`; they must be reviewed and signed off by a registered pharmacist before being presented as expert-reviewed guidance.

## Compliance gates (runtime configuration)

`complianceConfig` (single document, editable by `SUPER_ADMIN` via `PUT /admin/compliance`, audited):

| Gate | Effect when off |
| --- | --- |
| `collectionEnabled` | `/collections` requests return `422 COLLECTION_UNAVAILABLE`; eligibility shows disabled |
| `collectionEnabledStates` | Requests for states outside the list return `422 REGION_NOT_SUPPORTED` |
| `pharmacyOrdersEnabled` | `POST /orders` returns `422 PHARMACY_ORDERS_DISABLED` |
| `rewardsEnabled` | Awards are skipped; redeeming returns `422 REWARDS_DISABLED` |
| `ocrEnabled` | `/medicines/scan` returns `422 OCR_DISABLED` |
| `prescriptionEnforcementEnabled` | Informational flag; the prescription gate is always enforced in code regardless of this value |

## Security controls

- Spring Security stateless filter chain; JWT access tokens (HS256, 120 min default) with rotating, hashed refresh tokens (7 days, TTL-indexed).
- BCrypt password hashing; self-registration only creates `CONSUMER`.
- Method-level `@PreAuthorize` for admin, pharmacist and partner endpoints plus resource-level ownership/membership checks in services.
- In-memory fixed-window rate limiting on auth endpoints (20 requests/min/IP/path); swap for Redis behind the same filter for multi-instance deployments.
- Bean Validation on all request DTOs; consistent JSON error envelope.
- File upload validation (content type, size) for scanner images and prescriptions; server-generated storage keys; path traversal protection.
- Audit log (`auditLogs`) for partner verification, user status changes, compliance config changes, collection outcome verification, order status updates, prescription uploads/reviews/file views.
- Secrets via environment variables (`JWT_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `MONGODB_URI`); no keys in source.

## Known limitations (MVP scope)

- Email/SMS/WhatsApp are interface-only (logging providers). OTP codes are returned in API responses only when `demo-mode=true`.
- Maps are browser geolocation + haversine distance; no Google Maps/Mapbox key integration yet.
- Delivery assignment selects the first verified delivery partner; production needs dispatch rules / partner integration.
- Reward redemption balance checks are not wrapped in a multi-document transaction on standalone MongoDB (see data-model notes); use Atlas replica sets + transactions for production.
- Native mobile applications are deferred (the web app is a mobile-first, installable PWA).
