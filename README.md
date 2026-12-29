<h1 align="center">MedLoop</h1>
<img src="https://raw.githubusercontent.com/prem-prasad1710/MedLoop/refs/heads/main/Image.png" alt='banner image'>

<h2 align="center">Give medicines a responsible next chapter</h2>

MedLoop is a medicine lifecycle management platform for Indian households. It helps families track the medicines they keep at home, get timely expiry reminders, return unused or expired medicines through **authorised collection partners** where available, and order from **licence-verified pharmacy partners** with registered-pharmacist prescription review.

> This repository ships the **first milestone MVP**: a production-quality Spring Boot backend, a React web application (marketing website + consumer app + partner portals + operations admin console), automated tests, and browser E2E flows. A separate native mobile app is intentionally deferred — the web app is a mobile-first, installable PWA.

---

## What's built

### Public marketing website (10 pages + knowledge centre)
Home · How MedLoop works · For individuals & families · For pharmacies · Safe collection · Our environmental mission · About · Contact · Privacy Policy · Terms & Conditions · Medicine Safety Knowledge Centre (article pages).

### Consumer application
| Area | Highlights |
| --- | --- |
| Home dashboard | Greeting, cabinet summary, expiry breakdown chart (Recharts), upcoming reminders, recent orders, Impact Points, verified environmental impact with methodology note, quick actions |
| Smart medicine scanner | Upload / camera capture, OCR provider abstraction (`OcrProvider`), demo `StubOcrProvider`; low-confidence fields are discarded, missing expiry dates are **never invented**, user reviews and confirms every field |
| My Medicine Cabinet | Search, filter by expiry status/category, sort, pagination, add/edit/remove, assigned family member, quantity, lifecycle passport timeline |
| Expiry Intelligence | Expiry classification (expired / within 30 days / within recorded expiry / missing), daily reminder scheduler, configurable notification preferences, idempotent notification dedupe |
| Safe Collection | Eligibility check by state + category + condition, quantity/condition entry, pickup address, honest "request is not disposal" messaging, cancellation |
| Collection Tracking | 7-stage progress tracker + event log; role-aware actions for collection partners (schedule, handover, facility receipt) and admins (verify outcome) |
| Pharmacy Marketplace | Verified pharmacy discovery with optional geolocation distance, catalogue, price comparison across verified pharmacies |
| Cart & Orders | Single-pharmacy cart, delivery options (pickup/standard/express), prescription upload, demo payment flow (UPI/Card/Netbanking), order tracking, cancel with demo refund |
| Rewards | Impact Points balance, earning rules, ledger, demo rewards catalogue, redemption with idempotency key and redemption codes |
| Household Insights | Monthly household audit (+20 pts), waste-prevention insights, verified impact profile with labelled environmental estimate |
| Family Care Mode | Households, members with Admin/Member/View-only roles, invitations, explicit recorded consent |
| Settings | Profile, phone OTP verification, notification preferences, light/dark theme, role shortcuts |

### Partner portals
- **Pharmacy portal** — verification status, orders (process / dispatch), prescription review queue (registered pharmacist: approve / reject / request clarification), catalogue management (add product, stock, visibility).
- **Delivery portal** — assignment list, accept, picked up, out for delivery, handover proof, failed delivery reporting.
- **Collection portal** — uses the collection pages with collection-partner actions (schedule, confirm handover, record facility receipt).

### Operations admin console
Dashboard metrics + collections-by-status chart · User management (enable/disable, audited) · Partner verification (pharmacy, collection, delivery: approve / reject / suspend, audited) · Collection monitoring + disposal outcome verification · Order monitoring · Audit logs · Compliance gates (super admin only).

### Backend modules (`com.medloop`)
`config` · `common` · `security` · `auth` · `users` · `households` · `medicines` · `scanner` · `expiry` · `notifications` · `collection` · `disposal` · `pharmacies` · `prescriptions` · `orders` · `payments` · `delivery` · `rewards` · `analytics` · `audit` · `admin` · `knowledge` · `demo`

Provider abstractions keep external services replaceable: `OcrProvider`, `SmsProvider`, `EmailProvider`, `PaymentProvider`, `FileStorage`.

---

## Repository layout

```
medloop/
├── apps/
│   ├── api/                 Spring Boot 3.5 · Java 21 · Maven · MongoDB
│   └── web/                 React 19 · TypeScript · Vite · Tailwind CSS v4 · shadcn-style UI
├── docs/
│   ├── architecture.md      Modules, invariants, provider abstractions, frontend structure
│   ├── api-contracts.md     Endpoint & DTO contracts (v1)
│   ├── data-model.md        MongoDB collections, indexes, idempotency design
│   └── compliance.md        Compliance gates, enforced invariants, regulatory review areas
├── e2e/                     Playwright browser smoke flows (playwright-core)
├── .github/workflows/ci.yml CI: API tests, web tests + build, E2E smoke
├── docker-compose.yml       mongo + api + web (nginx)
└── .env.example
```

---

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, Radix UI primitives (shadcn-style components), React Router 7, TanStack Query 5, React Hook Form + Zod, Recharts, Lucide, Sonner |
| Backend | Java 21, Spring Boot 3.5, Spring Security (JWT), Spring Data MongoDB, Bean Validation, springdoc OpenAPI, Maven |
| Data | MongoDB 8 (local dev) / MongoDB Atlas (production) |
| Testing | JUnit 5 + MockMvc + Spring Boot Test (20 tests), Vitest + Testing Library (23 tests), Playwright-core browser smoke suite (15 steps) |
| Ops | Docker / docker-compose, GitHub Actions |

---

## Quick start (local)

### Prerequisites
- Java 21 (e.g. `brew install openjdk@21`) and Maven 3.9+
- Node.js 20+ (22 recommended) and npm
- MongoDB 7/8 running on `mongodb://127.0.0.1:27017` (e.g. `brew install mongodb-community` or `docker run -p 27017:27017 mongo:8.0`)

### 1. Start MongoDB
```bash
mongod --dbpath ./.data/mongo --port 27017
# or: docker compose up -d mongo
```

### 2. Run the API
```bash
cd apps/api
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home   # macOS Homebrew path
mvn spring-boot:run
```
The API starts on **http://localhost:8080** (`/actuator/health`, Swagger UI at `/swagger-ui.html`).
On first start with `MEDLOOP_DEMO_MODE=true` it seeds clearly-labelled demo data (users, a household with 10 medicines in different expiry states, 3 demo pharmacies including one pending verification, a verified demo collection partner, a delivery partner, reward catalogue, a scheduled collection, a verified-disposal collection, two demo orders and expiry notifications).

### 3. Run the web app
```bash
cd apps/web
npm install
npm run dev
```
Open **http://localhost:5173**. Vite proxies `/api` to `http://localhost:8080`.

### Demo accounts (demo mode only, shown on the login page)

| Role | Name | Email | Password |
| --- | --- | --- | --- |
| Consumer (Sharma Family household) | Aarav Sharma | `demo@medloop.in` | `Demo@1234` |
| Pharmacist & pharmacy partner | Dr. Meera Nair | `pharmacy@medloop.in` | `Demo@1234` |
| Collection partner | Ravi Kumar | `collector@medloop.in` | `Demo@1234` |
| Delivery partner | Suresh Yadav | `delivery@medloop.in` | `Demo@1234` |
| Operations & super admin | Ananya Iyer | `admin@medloop.in` | `Admin@1234` |
| Pending pharmacy applicant | Vikram Rao | `pending@medloop.in` | `Demo@1234` |

Also seeded: Priya Sharma (`priya@medloop.in` / `Demo@1234`) as a member of the demo household.

**Demo hints**
- Scanner: files named with `noexpiry` simulate a pack with no readable expiry date; `lowconf` simulates a blurry image; any other JPG/PNG/WEBP returns a sample extraction. All results are labelled as the demo stub provider.
- Safe collection is enabled for **KARNATAKA** only. Choosing another state shows how unsupported regions are declined.
- Admin → Compliance gates lets you turn features off; Admin → Partners lets you approve/reject/suspend the pending demo partners.

### Environment variables
See [`.env.example`](.env.example). Key API settings: `MONGODB_URI`, `JWT_SECRET`, `MEDLOOP_DEMO_MODE`, `MEDLOOP_STORAGE_DIR`, `MEDLOOP_WEB_ORIGIN`, `MEDLOOP_COLLECTION_STATES`, `PAYMENT_WEBHOOK_SECRET`.

---

## Testing

```bash
# Backend: unit + integration tests (needs MongoDB on 127.0.0.1:27017; uses medloop_test database)
cd apps/api && mvn test            # 20 tests

# Frontend: unit & component tests + typecheck + build
cd apps/web && npm test && npm run build   # 23 tests

# Browser E2E (API + web running, demo mode seeded)
cd e2e && npm install && node smoke.mjs
```

`e2e/smoke.mjs` drives the real UI against the real API and asserts:
1. Register → OTP verification → add medicine → request collection → partner schedule/handover/facility receipt → admin verifies outcome → consumer sees verified outcome, +50 Impact Points and the medicine removed from the cabinet.
2. Prescription-required pharmacy order → payment blocked until the pharmacist approves → pay → pharmacy dispatch → delivery partner proof → consumer sees Delivered.
3. Consumer is blocked from `/admin`.
4. Scanner leaves a missing expiry date blank and saves the medicine as "Expiry missing".
5. Mobile bottom navigation renders (Home, Medicines, Collect, Pharmacy, Profile).

### Backend tests cover the ten critical scenarios
| # | Scenario | Test |
| --- | --- | --- |
| 1 | Cannot access another household's medicine records | `AccessControlTests.scenario1_*` (+ viewer role) |
| 2 | Consumer cannot access pharmacy admin endpoints | `AccessControlTests.scenario2_*` |
| 3 | Unverified pharmacies cannot fulfil orders | `PharmacyOrderTests.scenario3_*` |
| 4 | Prescription requirements cannot be bypassed | `PharmacyOrderTests.scenario4_*` |
| 5 | Collection request never automatically becomes a verified disposal | `CollectionLifecycleTests.scenario5_and_8_*` |
| 6 | Household-returned medicines can never be relisted as pharmacy stock | `CollectionLifecycleTests.scenario6_*` |
| 7 | Duplicate payment callbacks cannot duplicate orders or charges | `PharmacyOrderTests.scenario7_*` |
| 8 | Duplicate collection events cannot generate duplicate rewards | `CollectionLifecycleTests.scenario5_and_8_*` |
| 9 | Expiry information is never silently invented by OCR | `ScannerTests` |
| 10 | Prescription files cannot be accessed publicly | `AccessControlTests.scenario10_*` |

---

## Docker

```bash
docker compose up --build
# web: http://localhost:5173  ·  api: http://localhost:8080  ·  mongo: 27017
```
The web container serves the built SPA through nginx and proxies `/api` to the API container. Prescription files live in the `private-files` volume (never in the web root).

## CI

`.github/workflows/ci.yml` runs three jobs on GitHub Actions: API tests against a MongoDB service container, web tests + production build, and the Playwright browser smoke flows against the packaged API and `vite preview`.

---

## Architecture & design highlights

- **Modular monolith** — one Spring Boot deployable, packages separated by business domain. Controllers are thin; business rules live in services; DTOs are records; MongoDB documents never leak to clients.
- **Resource-level authorisation** — every household-scoped call verifies membership; partner endpoints verify ownership; admin endpoints are `@PreAuthorize`-guarded and audited.
- **Honest state machines** — collection statuses (`SUBMITTED → … → OUTCOME_VERIFIED`) and order statuses cannot skip gates; `verify-outcome` requires facility receipt and an operations/super admin.
- **Idempotency everywhere it matters** — unique indexes on `paymentEvents.eventId`, `payments.idempotencyKey`, `collectionEvents.dedupeKey`, `rewardsLedger(userId, reference, type)` and `rewardsRedemptions.idempotencyKey`; webhooks are HMAC-SHA256 verified.
- **Private prescription storage** — files are stored outside the web root via `FileStorage`; only the owner, the pharmacy's reviewing pharmacist or an admin can stream them, with `Cache-Control: no-store, private`; access is audited.
- **OCR as assistant, never authority** — low-confidence fields are dropped, missing expiry dates stay blank and are flagged, and medicine records are only created after explicit confirmation.
- **Design system** — Inter typography, light/dark themes driven by the brand palette (`#FAFAF8`, `#FFFFFF`, `#F2F2EE`, `#202420`, `#737B74`, `#167A61`, `#DDF2E8`, `#D69B37`, `#D9534F`; dark `#181B19`, `#222622`, `#1D211E`, `#F4F5F2`, `#76B99C`), skeleton loaders, empty states, toasts, confirmation dialogs and accessible forms throughout.
- **PWA shell** — manifest, icons, service worker (network-first for navigations/API, cache-first for static assets) and bottom navigation for mobile.

More detail: [`docs/architecture.md`](docs/architecture.md) · [`docs/api-contracts.md`](docs/api-contracts.md) · [`docs/data-model.md`](docs/data-model.md) · [`docs/compliance.md`](docs/compliance.md).

---

## Compliance posture (summary)

- MedLoop is **not** a licensed pharmacy, drug distributor or biomedical waste operator. Only verified pharmacy partners fulfil orders; only authorised partners collect; disposal outcomes are verified by operations.
- No peer-to-peer resale, donation, exchange or redistribution of household-returned medicines exists — by design, not just by policy.
- Compliance gates (`collectionEnabled`, `collectionEnabledStates`, `pharmacyOrdersEnabled`, `rewardsEnabled`, `ocrEnabled`) keep features disabled where partners or approvals are unavailable and are editable only by a super admin, with audit logging.
- Regulatory review checklists (Drugs and Cosmetics Act/Rules, Bio-Medical Waste Management Rules 2016, DPDP Act 2023, state rules) and known limitations are documented in [`docs/compliance.md`](docs/compliance.md).
- All demo data is labelled `demo` in the API and with badges/banners in the UI.

## Deferred / next steps

- **Native mobile app** (deferred by request; the current web app is mobile-first and installable as a PWA).
- Production adapters for OCR, SMS/OTP, email, WhatsApp, Razorpay, S3/Cloudinary private storage and maps.
- Redis-backed rate limiting and background-job coordination; MongoDB Atlas transactions for multi-document financial operations.
- Pharmacy-initiated applications from the UI (backend endpoint `POST /pharmacies/apply` exists; onboarding is seeded/admin-provisioned for now).
- Campaign management, support tickets, partner delivery dispatch rules and PDF disposal certificates.
