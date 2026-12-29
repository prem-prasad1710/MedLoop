package com.medloop.medicines;

public enum ExpiryStatus {
    /** Recorded expiry date has passed. */
    EXPIRED,
    /** Recorded expiry date is within the next 30 days. */
    EXPIRING_SOON,
    /** Expiry date is recorded and more than 30 days away. Not a guarantee that the medicine is safe to consume. */
    SAFE,
    /** No expiry date recorded. */
    UNKNOWN,
    /** Removed from the cabinet. */
    REMOVED
}
