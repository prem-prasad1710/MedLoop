package com.medloop.medicines;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/** Expiry classification based purely on the recorded expiry date. Never a clinical safety judgement. */
public final class ExpiryCalculator {

    public static final int EXPIRING_SOON_DAYS = 30;

    private ExpiryCalculator() {
    }

    public static ExpiryStatus status(LocalDate expiryDate, LocalDate today) {
        if (expiryDate == null) {
            return ExpiryStatus.UNKNOWN;
        }
        if (expiryDate.isBefore(today)) {
            return ExpiryStatus.EXPIRED;
        }
        if (!expiryDate.isAfter(today.plusDays(EXPIRING_SOON_DAYS))) {
            return ExpiryStatus.EXPIRING_SOON;
        }
        return ExpiryStatus.SAFE;
    }

    public static Long daysToExpiry(LocalDate expiryDate, LocalDate today) {
        if (expiryDate == null) {
            return null;
        }
        return ChronoUnit.DAYS.between(today, expiryDate);
    }
}
