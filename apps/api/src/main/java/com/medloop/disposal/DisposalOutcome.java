package com.medloop.disposal;

import java.time.Instant;

/** Verified final handling outcome, recorded only by an operations/super admin after facility receipt. */
public record DisposalOutcome(
        DisposalMethod method,
        String facilityName,
        String certificateRef,
        String notes,
        Instant verifiedAt,
        String verifiedBy
) {
}
