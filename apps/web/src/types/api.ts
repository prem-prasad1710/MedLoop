export type Role =
  | "CONSUMER"
  | "FAMILY_ADMIN"
  | "PHARMACY_PARTNER"
  | "PHARMACIST"
  | "COLLECTION_PARTNER"
  | "DELIVERY_PARTNER"
  | "OPERATIONS_ADMIN"
  | "SUPER_ADMIN";

export interface NotificationPreferences {
  expiryReminders: boolean;
  collectionUpdates: boolean;
  orderUpdates: boolean;
  rewardUpdates: boolean;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  roles: Role[];
  enabled: boolean;
  phoneVerified: boolean;
  notificationPreferences: NotificationPreferences;
  demo: boolean;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  user: User;
  devOtp?: string | null;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

// ---------------------------------------------------------------- households

export type HouseholdRole = "ADMIN" | "MEMBER" | "VIEWER";

export interface HouseholdMember {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  role: HouseholdRole;
  status: "ACTIVE" | "INVITED";
  joinedAt: string | null;
}

export interface Household {
  id: string;
  name: string;
  ownerId: string;
  myRole: HouseholdRole;
  members: HouseholdMember[];
  demo: boolean;
  createdAt: string;
}

export interface ConsentRecord {
  id: string;
  householdId: string;
  userId: string;
  scope: string;
  granted: boolean;
  createdAt: string;
}

// ---------------------------------------------------------------- medicines

export type MedicineCategory =
  | "ANALGESIC"
  | "ANTIBIOTIC"
  | "ANTACID"
  | "ANTIHISTAMINE"
  | "CARDIOVASCULAR"
  | "DIABETES"
  | "DERMATOLOGICAL"
  | "RESPIRATORY"
  | "VITAMIN_SUPPLEMENT"
  | "CONTROLLED"
  | "OTHER";

export type ExpiryStatus = "EXPIRED" | "EXPIRING_SOON" | "SAFE" | "UNKNOWN" | "REMOVED";
export type MedicineCondition = "UNUSED_SEALED" | "UNUSED_OPENED" | "EXPIRED_SEALED" | "EXPIRED_OPENED" | "DAMAGED";

export interface Medicine {
  id: string;
  householdId: string;
  name: string;
  brand: string | null;
  manufacturer: string | null;
  strength: string | null;
  dosageForm: string | null;
  batchNumber: string | null;
  manufacturingDate: string | null;
  expiryDate: string | null;
  quantity: number;
  unit: string;
  category: MedicineCategory;
  prescriptionRequired: boolean | null;
  storageNotes: string | null;
  notes: string | null;
  assignedMemberId: string | null;
  assignedMemberName: string | null;
  imageUrl: string | null;
  demo: boolean;
  expiryStatus: ExpiryStatus;
  daysToExpiry: number | null;
  detailsConfirmed: boolean;
  handedOver: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MedicinePayload {
  householdId?: string;
  name: string;
  brand?: string | null;
  manufacturer?: string | null;
  strength?: string | null;
  dosageForm?: string | null;
  batchNumber?: string | null;
  manufacturingDate?: string | null;
  expiryDate?: string | null;
  quantity: number;
  unit?: string;
  category: MedicineCategory;
  prescriptionRequired?: boolean | null;
  storageNotes?: string | null;
  notes?: string | null;
  assignedMemberId?: string | null;
  detailsConfirmed?: boolean;
}

export interface PassportEvent {
  id: string;
  type: string;
  label: string;
  detail: string | null;
  actorRole: string | null;
  occurredAt: string;
}

export interface Passport {
  medicineId: string;
  medicineName: string;
  events: PassportEvent[];
}

export interface ExpirySummary {
  expired: number;
  expiringSoon: number;
  safe: number;
  unknown: number;
  total: number;
}

export interface OcrField {
  value: string;
  confidence: number;
}

export interface ScanExtracted {
  name: string | null;
  brand: string | null;
  manufacturer: string | null;
  strength: string | null;
  dosageForm: string | null;
  batchNumber: string | null;
  manufacturingDate: string | null;
  expiryDate: string | null;
  prescriptionRequired: boolean | null;
  overallConfidence: number;
  fields: Record<string, OcrField>;
}

export interface ScanResult {
  scanId: string;
  status: "NEEDS_REVIEW" | "LOW_CONFIDENCE" | "FAILED" | "CONFIRMED";
  provider: string;
  demo: boolean;
  message: string;
  warnings: string[];
  extracted: ScanExtracted | null;
}

// ---------------------------------------------------------------- notifications

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  medicineId: string | null;
  collectionId: string | null;
  orderId: string | null;
  read: boolean;
  createdAt: string;
}

// ---------------------------------------------------------------- collections

export type CollectionStatus =
  | "SUBMITTED"
  | "ELIGIBILITY_REVIEW"
  | "REJECTED"
  | "PENDING_PARTNER"
  | "PARTNER_ASSIGNED"
  | "SCHEDULED"
  | "COLLECTED"
  | "RECEIVED_AT_FACILITY"
  | "OUTCOME_VERIFIED"
  | "CANCELLED";

export interface PickupAddress {
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  pincode: string;
}

export interface CollectionItemEligibility {
  medicineId: string;
  eligible: boolean;
  reasons: string[];
  handling: string;
}

export interface EligibilityResponse {
  collectionEnabled: boolean;
  regionSupported: boolean;
  state: string;
  regionNote: string;
  rulesNote: string;
  items: CollectionItemEligibility[];
}

export interface CollectionItem {
  medicineId: string;
  medicineName: string;
  category: MedicineCategory;
  quantity: number;
  unit: string;
  condition: MedicineCondition;
  eligible: boolean;
  handling: string;
  reasons: string[];
}

export interface DisposalOutcome {
  method: "INCINERATION" | "AUTHORISED_RECYCLING" | "RETURNED_TO_MANUFACTURER" | "OTHER_AUTHORISED";
  facilityName: string;
  certificateRef: string | null;
  notes: string | null;
  verifiedAt: string;
  verifiedBy: string;
}

export interface CollectionPartnerSummary {
  id: string;
  name: string;
  phone: string;
  demo: boolean;
}

export interface CollectionRequest {
  id: string;
  householdId: string;
  requestedBy: string;
  items: CollectionItem[];
  status: CollectionStatus;
  partner: CollectionPartnerSummary | null;
  pickupAddress: PickupAddress;
  scheduledFor: string | null;
  scheduledSlot: string | null;
  outcome: DisposalOutcome | null;
  notes: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionEvent {
  id: string;
  type: string;
  label: string;
  detail: string | null;
  actorRole: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------- pharmacy

export type PartnerVerificationStatus = "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED";

export interface Pharmacy {
  id: string;
  name: string;
  licenceNumber: string;
  licenceType: string;
  licenceExpiry: string | null;
  licenceVerified: boolean;
  licenceVerifiedUntil: string | null;
  verificationStatus: PartnerVerificationStatus;
  rejectionReason: string | null;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  lat: number | null;
  lng: number | null;
  phone: string;
  email: string | null;
  ownerName: string;
  businessHours: string | null;
  deliveryAvailable: boolean;
  deliveryFee: number;
  minOrderValue: number;
  distanceKm: number | null;
  demo: boolean;
}

export interface PharmacyProduct {
  id: string;
  pharmacyId: string;
  name: string;
  brand: string | null;
  manufacturer: string | null;
  strength: string | null;
  dosageForm: string | null;
  category: MedicineCategory;
  prescriptionRequired: boolean;
  price: number;
  mrp: number;
  stock: number;
  inStock: boolean;
  active: boolean;
  demo: boolean;
}

export interface Offer {
  productId: string;
  pharmacyId: string;
  pharmacyName: string;
  price: number;
  mrp: number;
  inStock: boolean;
  deliveryAvailable: boolean;
  deliveryFee: number;
  category: MedicineCategory;
  demo: boolean;
}

export interface ProductGroup {
  key: string;
  name: string;
  brand: string | null;
  strength: string | null;
  dosageForm: string | null;
  manufacturer: string | null;
  prescriptionRequired: boolean;
  offers: Offer[];
}

export interface ProductSearchResponse {
  query: string;
  groups: ProductGroup[];
}

// ---------------------------------------------------------------- prescriptions

export type PrescriptionStatus = "UPLOADED" | "APPROVED" | "REJECTED" | "CLARIFICATION_REQUESTED";

export interface PrescriptionReview {
  pharmacistId: string;
  pharmacistName: string;
  decision: PrescriptionStatus;
  notes: string | null;
  reviewedAt: string;
}

export interface Prescription {
  id: string;
  orderId: string | null;
  uploadedBy: string;
  fileName: string;
  contentType: string;
  size: number;
  status: PrescriptionStatus;
  review: PrescriptionReview | null;
  createdAt: string;
}

// ---------------------------------------------------------------- orders

export type OrderStatus =
  | "AWAITING_PRESCRIPTION_REVIEW"
  | "CLARIFICATION_REQUIRED"
  | "AWAITING_PAYMENT"
  | "PAYMENT_FAILED"
  | "PAID"
  | "PROCESSING"
  | "DISPATCHED"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED"
  | "REJECTED";

export interface OrderItem {
  productId: string;
  name: string;
  brand: string | null;
  strength: string | null;
  dosageForm: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  prescriptionRequired: boolean;
}

export interface OrderPaymentInfo {
  paymentId: string;
  status: string;
  method: string | null;
  providerOrderId: string | null;
  paidAt: string | null;
}

export interface OrderDeliveryInfo {
  assignmentId: string;
  partnerName: string;
  status: string;
  proof: string | null;
}

export interface OrderTimelineEntry {
  status: string;
  label: string;
  note: string | null;
  at: string;
}

export interface ShippingAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  pincode: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  consumerId: string;
  pharmacyId: string;
  pharmacyName: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  status: OrderStatus;
  deliveryAddress: ShippingAddress;
  deliveryOption: "STANDARD" | "EXPRESS" | "PICKUP";
  prescriptionId: string | null;
  prescriptionStatus: string | null;
  payment: OrderPaymentInfo | null;
  delivery: OrderDeliveryInfo | null;
  placedAt: string;
  updatedAt: string;
  timeline: OrderTimelineEntry[];
  demo: boolean;
}

// ---------------------------------------------------------------- delivery

export type DeliveryAssignmentStatus =
  | "ASSIGNED"
  | "ACCEPTED"
  | "PICKED_UP"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "FAILED"
  | "CANCELLED";

export interface DeliveryAssignment {
  id: string;
  orderId: string;
  orderNumber: string;
  deliveryPartnerName: string;
  pickupAddress: string;
  dropAddress: string;
  recipientName: string;
  recipientPhone: string;
  itemsSummary: string;
  status: DeliveryAssignmentStatus;
  timeline: { status: string; label: string; note: string | null; at: string }[];
  proof: { recipientName: string; note: string | null; confirmedAt: string } | null;
  assignedAt: string;
  updatedAt: string;
  demo: boolean;
}

// ---------------------------------------------------------------- rewards

export interface RewardBalance {
  balance: number;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
}

export interface RewardLedgerEntry {
  id: string;
  type: "EARN" | "REDEEM" | "EXPIRE";
  points: number;
  reason: string;
  reference: string;
  description: string;
  createdAt: string;
  expiresAt: string | null;
}

export interface RewardCatalogueItem {
  id: string;
  name: string;
  description: string;
  partnerName: string;
  category: "WELLNESS" | "ENVIRONMENT" | "DELIVERY_FEE" | "PARTNER_DISCOUNT";
  pointsCost: number;
  stock: number;
  active: boolean;
  demo: boolean;
}

export interface RewardRedemption {
  id: string;
  rewardId: string;
  rewardName: string;
  pointsSpent: number;
  code: string;
  status: string;
  demo: boolean;
  createdAt: string;
}

export interface RedeemResponse {
  redemption: RewardRedemption;
  balance: RewardBalance;
}

// ---------------------------------------------------------------- analytics

export interface DashboardData {
  greetingName: string;
  household: Household;
  totalMedicines: number;
  expiringSoon: number;
  expired: number;
  expiryUnknown: number;
  pendingCollections: number;
  recentOrders: Order[];
  upcomingReminders: AppNotification[];
  impactPoints: number;
  environmentalImpact: { verifiedHandovers: number; itemsDiverted: number; methodologyNote: string };
}

export interface HouseholdAudit {
  householdId: string;
  generatedAt: string;
  total: number;
  expired: number;
  expiringSoon: number;
  safe: number;
  unknown: number;
  missingInfo: number;
  needsReview: number;
  collectionEligible: number;
  collectionIneligible: number;
  recommendations: string[];
  auditCompletedThisMonth: boolean;
}

export interface AuditCompleteResponse {
  audit: HouseholdAudit;
  pointsAwarded: number;
  pointsBalance: number;
}

export interface WasteInsight {
  title: string;
  description: string;
  severity: "INFO" | "TIP" | "ATTENTION";
}

export interface WasteInsights {
  insights: WasteInsight[];
  patterns: {
    frequentlyUnused: number;
    repeatedExpiry: number;
    duplicates: number;
    missingExpiryCount: number;
    categoriesExpiring: Record<string, number>;
  };
  note: string;
}

export interface ImpactProfile {
  points: number;
  balance: number;
  auditsCompleted: number;
  handoversVerified: number;
  collectionsVerified: number;
  educationCompleted: number;
  campaignsParticipated: number;
  environmentalEstimate: {
    verifiedHandovers: number;
    estimatedItemsDiverted: number;
    estimatedWasteDivertedKg: number;
    methodologyNote: string;
    labelledAsEstimate: boolean;
  };
}

// ---------------------------------------------------------------- knowledge

export interface KnowledgeArticle {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  readMinutes: number;
  body: string;
  sources: string[];
  reviewedBy: string | null;
  expertReviewed: boolean;
  demo: boolean;
}

// ---------------------------------------------------------------- admin

export interface PartnerItem {
  type: "PHARMACY" | "COLLECTION" | "DELIVERY";
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  states: string[];
  licenceNumber: string | null;
  licenceType: string | null;
  licenceExpiry: string | null;
  authorisedUntil: string | null;
  verificationStatus: PartnerVerificationStatus;
  rejectionReason: string | null;
  notes: string | null;
  demo: boolean;
  createdAt: string;
}

export interface AdminDashboard {
  totalUsers: number;
  activeHouseholds: number;
  medicineRecords: number;
  collectionRequests: number;
  verifiedHandovers: number;
  activePharmacyPartners: number;
  pendingPartnerVerifications: number;
  orders: number;
  rewardTransactions: number;
  recentCollections: CollectionRequest[];
  pendingPartners: PartnerItem[];
}

export interface AuditLogEntry {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  summary: string;
  createdAt: string;
}

export interface ComplianceConfig {
  collectionEnabled: boolean;
  collectionEnabledStates: string[];
  pharmacyOrdersEnabled: boolean;
  rewardsEnabled: boolean;
  ocrEnabled: boolean;
  prescriptionEnforcementEnabled: boolean;
  demoMode: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

// ---------------------------------------------------------------- public

export interface DemoAccount {
  role: string;
  name: string;
  email: string;
  password: string;
}

export interface PublicConfig {
  demoMode: boolean;
  environmentLabel: string;
  compliance: {
    collectionEnabled: boolean;
    collectionEnabledStates: string[];
    pharmacyOrdersEnabled: boolean;
    rewardsEnabled: boolean;
  };
  demoAccounts: DemoAccount[];
}
