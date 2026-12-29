package com.medloop.medicines;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

class ExpiryCalculatorTest {

    private final LocalDate today = LocalDate.of(2026, 6, 15);

    @Test
    void missingExpiryDateIsUnknown_notSafe() {
        assertThat(ExpiryCalculator.status(null, today)).isEqualTo(ExpiryStatus.UNKNOWN);
        assertThat(ExpiryCalculator.daysToExpiry(null, today)).isNull();
    }

    @Test
    void pastDateIsExpired() {
        assertThat(ExpiryCalculator.status(today.minusDays(1), today)).isEqualTo(ExpiryStatus.EXPIRED);
        assertThat(ExpiryCalculator.daysToExpiry(today.minusDays(1), today)).isEqualTo(-1);
    }

    @Test
    void withinThirtyDaysIsExpiringSoon_boundariesInclusive() {
        assertThat(ExpiryCalculator.status(today, today)).isEqualTo(ExpiryStatus.EXPIRING_SOON);
        assertThat(ExpiryCalculator.status(today.plusDays(1), today)).isEqualTo(ExpiryStatus.EXPIRING_SOON);
        assertThat(ExpiryCalculator.status(today.plusDays(30), today)).isEqualTo(ExpiryStatus.EXPIRING_SOON);
        assertThat(ExpiryCalculator.daysToExpiry(today.plusDays(30), today)).isEqualTo(30);
    }

    @Test
    void beyondThirtyDaysIsSafeAccordingToRecordedDate() {
        assertThat(ExpiryCalculator.status(today.plusDays(31), today)).isEqualTo(ExpiryStatus.SAFE);
        assertThat(ExpiryCalculator.daysToExpiry(today.plusDays(31), today)).isEqualTo(31);
    }
}
