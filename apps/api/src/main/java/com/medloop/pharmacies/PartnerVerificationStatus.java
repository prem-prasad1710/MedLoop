package com.medloop.pharmacies;

/** Verification state shared by pharmacy, collection and delivery partners. Admin-controlled and audited. */
public enum PartnerVerificationStatus {
    PENDING,
    VERIFIED,
    REJECTED,
    SUSPENDED
}
