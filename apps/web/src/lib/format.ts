import type {
  CollectionStatus,
  DeliveryAssignmentStatus,
  ExpiryStatus,
  MedicineCategory,
  MedicineCondition,
  OrderStatus,
  PartnerVerificationStatus,
  PrescriptionStatus,
  Role,
} from "@/types/api";

export type Tone = "default" | "secondary" | "accent" | "success" | "warning" | "danger" | "muted" | "outline";

export const MEDICINE_CATEGORIES: { value: MedicineCategory; label: string }[] = [
  { value: "ANALGESIC", label: "Pain relief / fever" },
  { value: "ANTIBIOTIC", label: "Antibiotic" },
  { value: "ANTACID", label: "Acidity / antacid" },
  { value: "ANTIHISTAMINE", label: "Allergy / antihistamine" },
  { value: "CARDIOVASCULAR", label: "Heart / blood pressure" },
  { value: "DIABETES", label: "Diabetes" },
  { value: "DERMATOLOGICAL", label: "Skin" },
  { value: "RESPIRATORY", label: "Respiratory" },
  { value: "VITAMIN_SUPPLEMENT", label: "Vitamin / supplement" },
  { value: "CONTROLLED", label: "Controlled medicine" },
  { value: "OTHER", label: "Other" },
];

export const CATEGORY_LABELS: Record<MedicineCategory, string> = Object.fromEntries(
  MEDICINE_CATEGORIES.map((c) => [c.value, c.label]),
) as Record<MedicineCategory, string>;

export const MEDICINE_UNITS = ["tablets", "capsules", "bottles", "strips", "sachets", "tubes", "inhalers", "ml", "units"];

export const CONDITION_OPTIONS: { value: MedicineCondition; label: string; description: string }[] = [
  { value: "UNUSED_SEALED", label: "Unused, sealed", description: "Never opened, strip or bottle intact" },
  { value: "UNUSED_OPENED", label: "Unused, opened", description: "Opened but not used" },
  { value: "EXPIRED_SEALED", label: "Expired, sealed", description: "Past expiry date, pack intact" },
  { value: "EXPIRED_OPENED", label: "Expired, opened", description: "Past expiry date, pack opened" },
  { value: "DAMAGED", label: "Damaged or leaking", description: "Needs special handling — usually excluded" },
];

export const CONDITION_LABELS: Record<MedicineCondition, string> = Object.fromEntries(
  CONDITION_OPTIONS.map((c) => [c.value, c.label]),
) as Record<MedicineCondition, string>;

export const EXPIRY_META: Record<ExpiryStatus, { label: string; tone: Tone; helper: string }> = {
  EXPIRED: {
    label: "Expired",
    tone: "danger",
    helper: "This medicine has passed its recorded expiry date. Do not consume it — register it for safe collection where available.",
  },
  EXPIRING_SOON: {
    label: "Expires soon",
    tone: "warning",
    helper: "Recorded expiry date is within 30 days. Review the pack and plan what to do with it.",
  },
  SAFE: {
    label: "Within recorded expiry",
    tone: "success",
    helper: "The recorded expiry date has not passed. This is not a guarantee that the medicine is safe to consume — follow your prescription and storage instructions.",
  },
  UNKNOWN: {
    label: "Expiry missing",
    tone: "muted",
    helper: "No expiry date is recorded. Add it from the original packaging so MedLoop can remind you in time.",
  },
  REMOVED: {
    label: "Removed",
    tone: "muted",
    helper: "This record was removed from the cabinet.",
  },
};

export const COLLECTION_STATUS_META: Record<CollectionStatus, { label: string; tone: Tone }> = {
  SUBMITTED: { label: "Request submitted", tone: "secondary" },
  ELIGIBILITY_REVIEW: { label: "Eligibility review", tone: "secondary" },
  REJECTED: { label: "Not eligible", tone: "danger" },
  PENDING_PARTNER: { label: "Waiting for partner", tone: "warning" },
  PARTNER_ASSIGNED: { label: "Partner assigned", tone: "accent" },
  SCHEDULED: { label: "Collection scheduled", tone: "accent" },
  COLLECTED: { label: "Collected — handover confirmed", tone: "accent" },
  RECEIVED_AT_FACILITY: { label: "Received by authorised facility", tone: "accent" },
  OUTCOME_VERIFIED: { label: "Final outcome verified", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "muted" },
};

export const COLLECTION_STEPS: { status: CollectionStatus; label: string; description: string }[] = [
  { status: "SUBMITTED", label: "Request submitted", description: "Your collection request has been recorded." },
  { status: "ELIGIBILITY_REVIEW", label: "Eligibility review", description: "Location and category rules are checked." },
  { status: "PARTNER_ASSIGNED", label: "Partner assigned", description: "An authorised collection partner is allocated." },
  { status: "SCHEDULED", label: "Collection scheduled", description: "Pickup date and time slot confirmed." },
  { status: "COLLECTED", label: "Collected", description: "The partner confirmed the actual handover." },
  { status: "RECEIVED_AT_FACILITY", label: "Received by authorised facility", description: "An authorised facility has received the items." },
  { status: "OUTCOME_VERIFIED", label: "Final outcome verified", description: "Operations verified the final handling outcome." },
];

export function collectionStepIndex(status: CollectionStatus): number {
  switch (status) {
    case "SUBMITTED":
      return 0;
    case "ELIGIBILITY_REVIEW":
    case "PENDING_PARTNER":
      return 1;
    case "PARTNER_ASSIGNED":
      return 2;
    case "SCHEDULED":
      return 3;
    case "COLLECTED":
      return 4;
    case "RECEIVED_AT_FACILITY":
      return 5;
    case "OUTCOME_VERIFIED":
      return 6;
    default:
      return -1;
  }
}

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; tone: Tone }> = {
  AWAITING_PRESCRIPTION_REVIEW: { label: "Awaiting prescription review", tone: "warning" },
  CLARIFICATION_REQUIRED: { label: "Clarification requested", tone: "warning" },
  AWAITING_PAYMENT: { label: "Awaiting payment", tone: "secondary" },
  PAYMENT_FAILED: { label: "Payment failed", tone: "danger" },
  PAID: { label: "Paid", tone: "accent" },
  PROCESSING: { label: "Being prepared", tone: "accent" },
  DISPATCHED: { label: "Dispatched", tone: "accent" },
  OUT_FOR_DELIVERY: { label: "Out for delivery", tone: "accent" },
  DELIVERED: { label: "Delivered", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "muted" },
  REJECTED: { label: "Rejected", tone: "danger" },
};

export const PRESCRIPTION_STATUS_META: Record<PrescriptionStatus, { label: string; tone: Tone }> = {
  UPLOADED: { label: "Awaiting pharmacist review", tone: "warning" },
  APPROVED: { label: "Approved by pharmacist", tone: "success" },
  REJECTED: { label: "Rejected by pharmacist", tone: "danger" },
  CLARIFICATION_REQUESTED: { label: "Clarification requested", tone: "warning" },
};

export const DELIVERY_STATUS_META: Record<DeliveryAssignmentStatus, { label: string; tone: Tone }> = {
  ASSIGNED: { label: "New assignment", tone: "warning" },
  ACCEPTED: { label: "Accepted", tone: "accent" },
  PICKED_UP: { label: "Picked up", tone: "accent" },
  OUT_FOR_DELIVERY: { label: "Out for delivery", tone: "accent" },
  DELIVERED: { label: "Delivered", tone: "success" },
  FAILED: { label: "Failed", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "muted" },
};

export const VERIFICATION_META: Record<PartnerVerificationStatus, { label: string; tone: Tone }> = {
  PENDING: { label: "Pending verification", tone: "warning" },
  VERIFIED: { label: "Verified", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
  SUSPENDED: { label: "Suspended", tone: "danger" },
};

export const ROLE_LABELS: Record<Role, string> = {
  CONSUMER: "Consumer",
  FAMILY_ADMIN: "Family admin",
  PHARMACY_PARTNER: "Pharmacy partner",
  PHARMACIST: "Registered pharmacist",
  COLLECTION_PARTNER: "Collection partner",
  DELIVERY_PARTNER: "Delivery partner",
  OPERATIONS_ADMIN: "Operations admin",
  SUPER_ADMIN: "Super admin",
};

export const DISPOSAL_METHOD_LABELS: Record<string, string> = {
  INCINERATION: "Incineration",
  AUTHORISED_RECYCLING: "Authorised recycling",
  RETURNED_TO_MANUFACTURER: "Returned to manufacturer",
  OTHER_AUTHORISED: "Other authorised method",
};

export const REWARD_REASON_LABELS: Record<string, string> = {
  HOUSEHOLD_AUDIT: "Household medicine audit",
  COLLECTION_VERIFIED: "Verified safe collection",
  EDUCATION_COMPLETED: "Safety learning activity",
  CAMPAIGN_PARTICIPATION: "Community programme",
  REDEMPTION: "Reward redemption",
};
