package com.medloop.prescriptions;

import java.time.Instant;

public record PrescriptionReview(String pharmacistId, String pharmacistName, PrescriptionStatus decision,
                                 String notes, Instant reviewedAt) {
}
