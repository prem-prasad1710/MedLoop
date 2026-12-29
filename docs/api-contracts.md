# MedLoop API Contracts (v1)

Base path: `/api/v1`. JSON unless noted. Auth: `Authorization: Bearer <accessToken>`.

Errors (all non-2xx):

```json
{ "timestamp": "2026-12-28T10:00:00Z", "status": 422, "code": "PRESCRIPTION_REQUIRED", "message": "…", "path": "/api/v1/orders", "fieldErrors": { "field": "message" } }
```

Pagination envelope: `{ "content": [...], "page": 0, "size": 20, "totalElements": 0, "totalPages": 0 }`.

Roles: `CONSUMER`, `FAMILY_ADMIN`, `PHARMACY_PARTNER`, `PHARMACIST`, `COLLECTION_PARTNER`, `DELIVERY_PARTNER`, `OPERATIONS_ADMIN`, `SUPER_ADMIN`.

## Auth

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| POST | `/auth/register` | `{fullName, email, phone, password}` | 201 `AuthResponse` |
| POST | `/auth/login` | `{email, password}` | `AuthResponse` |
| POST | `/auth/refresh` | `{refreshToken}` | `AuthResponse` |
| POST | `/auth/logout` | `{refreshToken}` | 204 |
| POST | `/auth/verify-otp` | `{phone, code}` | `{verified: true}` |
| POST | `/auth/resend-otp` | `{phone}` | `{sent: true, devCode?}` |

`AuthResponse = { accessToken, refreshToken, user: User }`
`User = { id, fullName, email, phone, roles: string[], phoneVerified, notificationPreferences: { expiryReminders, collectionUpdates, orderUpdates, rewardUpdates }, createdAt }`

## Users / Households

- `GET /users/me` → User
- `PATCH /users/me` → `{fullName?, phone?, notificationPreferences?}` → User
- `POST /households` `{name}` → Household (creator becomes FAMILY_ADMIN; a personal household is created on registration)
- `GET /households` → Household[] (mine, with `myRole` and `members[]`)
- `GET /households/{id}` → Household
- `POST /households/{id}/members` `{email, name?, role: ADMIN|MEMBER|VIEWER}` → HouseholdMember `{userId, name, email, role, status: ACTIVE|INVITED, joinedAt}`
- `DELETE /households/{id}/members/{userId}` → 204
- `GET /households/{id}/inventory` → Medicine[]
- `POST /households/{id}/consent` `{scope, granted}` → ConsentRecord
- `GET /households/{id}/consent` → ConsentRecord[] (newest first)

`Household = { id, name, ownerId, myRole, members[], createdAt }`

## Medicines

`Medicine = { id, householdId, name, brand, manufacturer, strength, dosageForm, batchNumber, manufacturingDate, expiryDate, quantity, unit, category, prescriptionRequired, storageNotes, notes, assignedMemberId, assignedMemberName, imageUrl, demo, expiryStatus: EXPIRED|EXPIRING_SOON|SAFE|UNKNOWN, daysToExpiry, detailsConfirmed, createdAt, updatedAt }`

- `GET /medicines?householdId=&q=&status=&category=&assignedMemberId=&page=0&size=20&sort=expiryDate,asc` → Page<Medicine>
- `POST /medicines` `{householdId?, name, brand?, manufacturer?, strength?, dosageForm?, batchNumber?, manufacturingDate?, expiryDate?, quantity, unit, category, prescriptionRequired?, storageNotes?, notes?, assignedMemberId?, detailsConfirmed?}` → 201 Medicine
- `GET /medicines/{id}` → Medicine
- `PUT /medicines/{id}` (full update, same shape as create) → Medicine
- `DELETE /medicines/{id}` → 204 (soft delete: status REMOVED, lifecycle event recorded)
- `GET /medicines/{id}/passport` → `{ medicineId, medicineName, events: [{ type, label, detail, occurredAt }] }`
- `GET /medicines/expiry-summary?householdId=` → `{ expired, expiringSoon, safe, unknown, total }`
- `POST /medicines/scan` (multipart `file`) → 201 `ScanResult`
- `POST /medicines/scan/{scanId}/confirm` (body as `POST /medicines`) → 201 Medicine

`ScanResult = { scanId, status: NEEDS_REVIEW|LOW_CONFIDENCE|FAILED, provider, demo, message, warnings: string[], extracted: { name, brand, manufacturer, strength, dosageForm, batchNumber, manufacturingDate, expiryDate, prescriptionRequired, overallConfidence, fields: { field: { value, confidence } } } }` — unknown fields are `null`; expiry is never invented.

## Expiry / Notifications

- `GET /notifications?unreadOnly=false` → Notification[] `{ id, type, title, message, medicineId, collectionId, read, createdAt }`
- `POST /notifications/{id}/read` → Notification
- `POST /notifications/read-all` → `{ updated }`
- `POST /expiry/run-reminders` (admin) → `{ created, evaluated }` (daily scheduler runs the same job)

## Collection

`CollectionRequest = { id, householdId, requestedBy, items: [{ medicineId, medicineName, category, quantity, unit, condition, eligibility: { eligible, reasons[] } }], status, partner: { id, name, phone, demo } | null, pickupAddress, scheduledFor, scheduledSlot, events: CollectionEvent[], outcome: { method, facilityName, certificateRef, notes, verifiedAt, verifiedBy } | null, notes, createdAt, updatedAt }`

Statuses: `SUBMITTED → ELIGIBILITY_REVIEW → (REJECTED | PENDING_PARTNER → PARTNER_ASSIGNED → SCHEDULED → COLLECTED → RECEIVED_AT_FACILITY → OUTCOME_VERIFIED)`, `CANCELLED` before COLLECTED.

`CollectionEvent = { id, type, label, detail, actorRole, createdAt, idempotencyKey }`
Event types: `REQUEST_SUBMITTED, ELIGIBILITY_REVIEWED, PARTNER_ASSIGNED, COLLECTION_SCHEDULED, HANDOVER_VERIFIED, RECEIVED_AT_FACILITY, OUTCOME_VERIFIED, REQUEST_CANCELLED, REQUEST_REJECTED`.

- `GET /collections/eligibility?householdId=&medicineIds=a,b` → `{ collectionEnabled, regionSupported, items: [{ medicineId, eligible, reasons[] }], rulesNote }`
- `POST /collections` `{householdId?, items: [{medicineId, quantity, condition}], pickupAddress, notes?}` → 201 CollectionRequest
- `GET /collections?status=&page=&size=` → Page<CollectionRequest> (consumer: own households; partner: assigned; admin: all)
- `GET /collections/{id}` → CollectionRequest
- `POST /collections/{id}/schedule` (COLLECTION_PARTNER owning partner or admin) `{scheduledFor, slot}` → CollectionRequest
- `POST /collections/{id}/handover` (COLLECTION_PARTNER / admin) `{method, proofNote, idempotencyKey}` → CollectionRequest (idempotent)
- `POST /collections/{id}/receive` (COLLECTION_PARTNER / admin) `{facilityName}` → CollectionRequest
- `POST /collections/{id}/verify-outcome` (OPERATIONS_ADMIN / SUPER_ADMIN) `{method: INCINERATION|AUTHORISED_RECYCLING|RETURNED_TO_MANUFACTURER|OTHER_AUTHORISED, facilityName, certificateRef, notes}` → CollectionRequest
- `POST /collections/{id}/cancel` (consumer, before COLLECTED) → CollectionRequest
- `GET /collections/{id}/timeline` → CollectionEvent[]
- `GET /collection-partners` → CollectionPartner[] (admin; demo partners flagged)

Conditions: `UNUSED_SEALED, UNUSED_OPENED, EXPIRED_SEALED, EXPIRED_OPENED, DAMAGED`.

## Pharmacies & Catalogue (public marketplace shows VERIFIED only)

`Pharmacy = { id, name, licenceNumber, licenceType, licenceExpiry, licenceVerified, verificationStatus: PENDING|VERIFIED|REJECTED|SUSPENDED, addressLine, city, state, pincode, lat, lng, phone, email, ownerName, businessHours, deliveryAvailable, deliveryFee, minOrderValue, distanceKm, demo, rejectionReason }`
`PharmacyProduct = { id, pharmacyId, name, brand, manufacturer, strength, dosageForm, category, prescriptionRequired, price, mrp, stock, inStock, active, demo }`

- `GET /pharmacies?q=&lat=&lng=&radiusKm=10` → Pharmacy[] (VERIFIED only)
- `GET /pharmacies/nearby?lat=&lng=&radiusKm=10` → Pharmacy[]
- `GET /pharmacies/{id}` → Pharmacy (404 unless VERIFIED, or owner/admin)
- `GET /pharmacies/{id}/products?q=` → PharmacyProduct[]
- `GET /products/search?q=` → `{ query, groups: [{ key, name, brand, strength, dosageForm, manufacturer, prescriptionRequired, offers: [{ productId, pharmacyId, pharmacyName, price, mrp, inStock, deliveryAvailable, deliveryFee, category, demo }] }] }`
- `POST /pharmacies/apply` (PHARMACY_PARTNER) → Pharmacy (PENDING)
- `GET /pharmacies/me` (PHARMACY_PARTNER) → Pharmacy
- `PUT /pharmacies/me` → Pharmacy
- `GET /pharmacies/me/products` (owner/staff) → PharmacyProduct[] (includes hidden/inactive)
- `POST /pharmacies/me/products` → 201 PharmacyProduct
- `PUT /pharmacies/me/products/{id}` → PharmacyProduct
- `PATCH /pharmacies/me/products/{id}/stock` `{stock, active?}` → PharmacyProduct

## Prescriptions (private files)

`Prescription = { id, orderId, uploadedBy, fileName, contentType, size, status: UPLOADED|APPROVED|REJECTED|CLARIFICATION_REQUESTED, review: { pharmacistId, pharmacistName, decision, notes, reviewedAt } | null, createdAt }`

- `POST /prescriptions` (multipart `file`, optional `orderId`) → 201 Prescription
- `GET /prescriptions` → Prescription[] (consumer: own; pharmacist: prescriptions linked to their pharmacy's orders)
- `GET /prescriptions/{id}` → Prescription (owner / reviewing pharmacist / admin)
- `GET /prescriptions/{id}/file` → bytes (owner / reviewing pharmacist / admin; `Cache-Control: private, no-store`)
- `POST /prescriptions/{id}/review` (PHARMACIST) `{decision: APPROVED|REJECTED|CLARIFICATION_REQUESTED, notes}` → Prescription

## Orders, Payments, Delivery

`Order = { id, orderNumber, consumerId, pharmacyId, pharmacyName, items: [{ productId, name, brand, strength, dosageForm, quantity, unitPrice, lineTotal, prescriptionRequired }], subtotal, deliveryFee, discount, total, status, deliveryAddress, deliveryOption, prescriptionId, prescriptionStatus, payment: { paymentId, status, method, providerOrderId }, delivery: { assignmentId, partnerName, status, proof } | null, placedAt, timeline: [{ status, label, at, note }], demo }`

Statuses: `AWAITING_PRESCRIPTION_REVIEW, CLARIFICATION_REQUIRED, AWAITING_PAYMENT, PAID, PROCESSING, DISPATCHED, OUT_FOR_DELIVERY, DELIVERED, CANCELLED, REJECTED, PAYMENT_FAILED`.

- `POST /orders` `{pharmacyId, items: [{productId, quantity}], deliveryAddress, deliveryOption: STANDARD|EXPRESS|PICKUP, prescriptionId?}` → 201 Order
  - Orders with any prescription-required product start as `AWAITING_PRESCRIPTION_REVIEW`; payment is rejected (`422 PRESCRIPTION_REQUIRED`) until a registered pharmacist approves the linked prescription. `EXPRESS` adds a ₹40 surcharge. `PICKUP` waives delivery fees.
- `GET /orders?status=&page=` → Page<Order> (consumer: own; pharmacy partner: their pharmacy; delivery: assigned; admin: all)
- `GET /orders/{id}` → Order
- `POST /orders/{id}/cancel` (consumer, before DISPATCHED) → Order
- `POST /orders/{id}/pay` (consumer) `{method: UPI|CARD|NETBANKING, idempotencyKey}` → Order (mock payment)
- `POST /payments/webhook` `{eventId, paymentId, orderId, status: SUCCESS|FAILED, signature}` → 200 `{received: true, duplicate: bool}` (public, HMAC verified with `X-Payment-Signature`, idempotent by `eventId`)
- `POST /orders/{id}/status` (PHARMACY_PARTNER owning order) `{status: PROCESSING|DISPATCHED, note?}` → Order
- `GET /delivery/assignments?status=` (DELIVERY_PARTNER) → DeliveryAssignment[]
- `POST /delivery/assignments/{id}/accept` → DeliveryAssignment
- `POST /delivery/assignments/{id}/status` `{status: PICKED_UP|OUT_FOR_DELIVERY|FAILED, note?}` → DeliveryAssignment
- `POST /delivery/assignments/{id}/proof` `{recipientName, otp?, note?, idempotencyKey}` → DeliveryAssignment (marks order DELIVERED)

## Rewards

`RewardCatalogueItem = { id, name, description, partnerName, category, pointsCost, stock, active, demo }`
`RewardLedgerEntry = { id, userId, type: EARN|REDEEM|EXPIRE, points, reason, reference, description, createdAt, expiresAt }`

- `GET /rewards/balance` → `{ balance, lifetimeEarned, lifetimeRedeemed }`
- `GET /rewards/transactions?page=` → Page<RewardLedgerEntry>
- `GET /rewards/catalogue` → RewardCatalogueItem[]
- `POST /rewards/redeem` `{rewardId}` (optional `Idempotency-Key` header) → `{ redemption: { id, rewardId, rewardName, pointsSpent, code, status, createdAt }, balance }`
- `GET /rewards/redemptions` → Redemption[]

Earning events (never for purchases/consumption): `HOUSEHOLD_AUDIT_COMPLETED` (+20, once per household per calendar month), `COLLECTION_OUTCOME_VERIFIED` (+50 per verified collection, one per collection), `EDUCATION_COMPLETED` (+10 once per article), `CAMPAIGN_PARTICIPATION` (+15 once per campaign).

## Analytics

- `GET /analytics/dashboard?householdId=` → `{ household, greetingName, totalMedicines, expiringSoon, expired, expiryUnknown, pendingCollections, recentOrders: OrderSummary[], upcomingReminders: Notification[], impactPoints, environmentalImpact: { verifiedHandovers, itemsDiverted, methodologyNote } }`
- `GET /analytics/household-audit?householdId=` → `{ householdId, generatedAt, total, expired, expiringSoon, safe, unknown, missingInfo, needsReview, collectionEligible, collectionIneligible, recommendations[], auditCompletedThisMonth }`
- `POST /analytics/household-audit/complete` `{householdId}` → `{ audit, pointsAwarded, pointsBalance }`
- `GET /analytics/waste-insights?householdId=` → `{ insights: [{ title, description, severity: INFO|TIP|ATTENTION }], patterns: { frequentlyUnused, repeatedExpiry, duplicates, missingExpiryCount, categoriesExpiring } }`
- `GET /analytics/impact-profile` → `{ points, balance, auditsCompleted, handoversVerified, collectionsVerified, educationCompleted, campaignsParticipated, environmentalEstimate: { verifiedHandovers, estimatedItemsDiverted, estimatedWasteDivertedKg, methodologyNote, labelledAsEstimate: true } }`
- `POST /knowledge/articles/{id}/complete` (auth) → `{ completed: true, pointsAwarded }`

## Knowledge Centre (public)

- `GET /knowledge/articles` → KnowledgeArticle[] `{ id, slug, title, summary, category, readMinutes, body, sources[], reviewedBy, expertReviewed, demo }`
- `GET /knowledge/articles/{slug}` → KnowledgeArticle

## Admin (OPERATIONS_ADMIN / SUPER_ADMIN; SUPER_ADMIN only for compliance config)

- `GET /admin/dashboard` → `{ totalUsers, activeHouseholds, medicineRecords, collectionRequests, verifiedHandovers, activePharmacyPartners, pendingPartnerVerifications, orders, rewardTransactions, recentCollections[], pendingPartners[] }`
- `GET /admin/users?q=&role=&page=` → Page<User>
- `PATCH /admin/users/{id}/status` `{enabled, reason}` → User (audited)
- `GET /admin/partners?type=PHARMACY|COLLECTION|DELIVERY&status=` → `{ type, items: [...] }`
- `POST /admin/partners/{id}/verify` `{type, decision: APPROVE|REJECT|SUSPEND, reason?, licenceVerifiedUntil?}` → partner (audited)
- `GET /admin/collections?status=&page=` → Page<CollectionRequest>
- `GET /admin/orders?status=&page=` → Page<Order>
- `GET /admin/orders?status=&page=&size=` → Page<Order>
- `GET /admin/audit-logs?page=&size=&action=` → Page<AuditLog>
- `GET /admin/compliance` → ComplianceConfig `{ collectionEnabled, collectionEnabledStates[], pharmacyOrdersEnabled, rewardsEnabled, prescriptionRequiredEnforcement, ocrEnabled, demoMode }`
- `PUT /admin/compliance` (SUPER_ADMIN) → ComplianceConfig (audited)

## Public

- `GET /public/config` → `{ demoMode, environmentLabel, compliance: { collectionEnabled, collectionEnabledStates, pharmacyOrdersEnabled, rewardsEnabled }, demoAccounts[] }`

## Idempotency & demo behaviour

- **Collection handover**: `POST /collections/{id}/handover` with the same `idempotencyKey` (or any replay after `COLLECTED`) returns the current request without writing a second `HANDOVER_VERIFIED` event. `receive` and `verify-outcome` are also replay-safe.
- **Payments**: `POST /orders/{id}/pay` accepts an optional `idempotencyKey`; repeated calls never create a second payment or timeline entry. Webhooks are HMAC-SHA256 signed over `eventId|paymentId|orderId|status`; duplicate `eventId`s return `{ received: true, duplicate: true }`.
- **Rewards**: awards are unique per `(userId, reference, type)`; repeated audit completion, article completion or outcome verification award nothing extra.
- **Demo mode** (`medloop.demo-mode=true`): `register` and `resend-otp` include `devOtp` / `devCode`, payments go through `MockPaymentProvider`, OCR uses `StubOcrProvider` (`provider: "stub-demo"`, `demo: true`), and seeded data carries `demo: true`.
