# MedLoop — Architecture

## Repository layout

```
medloop/
├── apps/
│   ├── api/          Spring Boot 3.5 modular monolith (Java 21, Maven, MongoDB)
│   └── web/          React 19 + TypeScript + Vite + Tailwind + shadcn-style UI (marketing site, consumer app, partner portals, admin)
├── docs/             Architecture, API contracts, data model, compliance gates
├── e2e/              Playwright smoke tests against the running stack
├── .github/workflows CI (api tests, web tests + build, e2e against a Mongo service)
├── docker-compose.yml
└── README.md
```

`apps/web` is a mobile-first, installable PWA (manifest + service worker + bottom navigation) and is the single frontend codebase for web and mobile.

## Backend modules (`com.medloop`)

| Package | Responsibility |
| --- | --- |
| `config` | `AppProperties` (JWT, demo mode, compliance gates, storage), SecurityConfig, CORS, OpenAPI, scheduling |
| `common` | Error envelope, `GlobalExceptionHandler`, typed exceptions, pagination wrapper, geo helpers |
| `security` | JWT issue/parse, auth filter, `UserPrincipal`, rate limiting, JSON 401/403 handlers |
| `auth` | Register, login, refresh/logout, OTP verification (`SmsProvider` abstraction) |
| `users` | User document, roles, profile and notification preferences |
| `households` | Households, membership and permissions, consent records |
| `medicines` | Household medicine records, expiry classification, lifecycle passport events |
| `inventory` | (folded into `medicines` for the MVP; inventory history is the passport event log) |
| `scanner` | Scan records, `OcrProvider` abstraction, stub provider for demo mode |
| `expiry` | Expiry intelligence, reminder generation (idempotent) |
| `notifications` | In-app notifications and read state |
| `collection` | Collection requests, eligibility rules, partner assignment, handover, timeline |
| `disposal` | Verified disposal outcomes (authorised facilities only) |
| `pharmacies` | Pharmacy profiles, licence verification, catalogue, inventory, discovery |
| `prescriptions` | Private file storage (`FileStorage` abstraction), prescription reviews |
| `orders` | Cart → order validation, prescription gate, status transitions |
| `payments` | `PaymentProvider` abstraction, mock Razorpay-compatible provider, idempotent webhook |
| `delivery` | Delivery partners, assignments, status updates, proof of handover |
| `rewards` | Impact Points ledger (append-only, unique references), catalogue, redemption |
| `analytics` | Consumer dashboard, household audit, waste prevention insights, impact profile |
| `audit` | Append-only audit log written for sensitive operations |
| `admin` | Admin metrics, user management, partner verification, compliance config |
| `knowledge` | Medicine Safety Knowledge Centre articles (seeded, labelled for expert review) |
| `demo` | Clearly labelled demo data seeder (demo profile only) |

Controllers are thin; services hold business rules; repositories are Spring Data MongoDB interfaces; DTOs are records; documents never leave the service layer.

## Provider abstractions

| Concern | Interface | MVP implementation | Production swap |
| --- | --- | --- | --- |
| OCR | `scanner.OcrProvider` | `StubOcrProvider` (demo, labelled) | pluggable vendor adapter |
| SMS/OTP | `auth.SmsProvider` | `LoggingSmsProvider` (code in logs + dev response) | Indian SMS gateway |
| Payments | `payments.PaymentProvider` | `MockPaymentProvider` (HMAC-signed webhook events) | Razorpay adapter |
| File storage | `prescriptions.FileStorage` | `LocalPrivateFileStorage` (outside web root, never publicly served) | S3/Cloudinary private bucket |
| Email | `notifications.EmailProvider` | `LoggingEmailProvider` | Resend/SendGrid |
| Maps / delivery dispatch | frontend geo + haversine, manual assignment | — | Google Maps/Mapbox, delivery partner API |

## Key invariants

1. Resource-level authorization: every household-scoped read/write verifies membership; every pharmacy-scoped write verifies ownership.
2. A pharmacy can only sell when `verificationStatus == VERIFIED` and licence is not expired. Verification is only changed by an admin action that is audited.
3. Prescription-required products cannot be ordered without an `APPROVED` prescription for that order, reviewed by a `PHARMACIST`.
4. A collection request never becomes a disposal: only an explicit `verify-outcome` by an admin/ops user creates a `DisposalRecord` and awards reward points.
5. Household-returned medicines are never written into `pharmacyProducts` / pharmacy stock, and there is no listing endpoint for them.
6. OCR never fills missing expiry dates or ingredients; missing/uncertain fields stay `null` and the user must confirm or enter values.
7. Payment webhooks, collection handovers and reward awards are idempotent (unique indexes + event de-duplication).
8. Prescription files live in private storage and are streamed only to the owner or an authorised reviewer.

## Frontend structure (`apps/web/src`)

```
components/ui/        shadcn-style primitives (button, card, dialog, tabs, ...)
components/layout/    MarketingLayout, AppShell (sidebar + mobile bottom nav), AdminLayout
components/shared/    StatCard, EmptyState, StatusBadge, PageHeader, Skeleton...
features/
  marketing/          10 public pages + knowledge centre
  auth/               Login, Register, VerifyOtp
  dashboard/          Overview
  medicines/          Cabinet, AddMedicine, ScanMedicine, MedicineDetail
  collection/         SafeCollection (request), Collections (list + tracking)
  pharmacy/           Discovery, price comparison, PharmacyDetail, Cart
  orders/             Orders list + detail (pay, track)
  rewards/            Balance, ledger, catalogue, redeem
  family/             Household + members + consent
  settings/           Profile & notification preferences
  partners/           Pharmacy portal, Delivery portal
  admin/              Dashboard, users, partners, collections, orders, audit logs
lib/                  api client, auth store, cart store, expiry helpers, formatters
```

Business logic lives in `src/lib` and TanStack Query hooks, not inside page components.
