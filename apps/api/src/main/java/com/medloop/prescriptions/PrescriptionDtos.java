package com.medloop.prescriptions;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class PrescriptionDtos {

    private PrescriptionDtos() {
    }

    public record ReviewDto(String pharmacistId, String pharmacistName, String decision, String notes,
                            Instant reviewedAt) {
        public static ReviewDto from(PrescriptionReview r) {
            return r == null ? null : new ReviewDto(r.pharmacistId(), r.pharmacistName(), r.decision().name(),
                    r.notes(), r.reviewedAt());
        }
    }

    /** Note: no storage key or file path is ever exposed to clients. */
    public record PrescriptionDto(String id, String orderId, String uploadedBy, String fileName, String contentType,
                                  long size, String status, ReviewDto review, Instant createdAt) {
        public static PrescriptionDto from(Prescription p) {
            return new PrescriptionDto(p.getId(), p.getOrderId(), p.getUploadedBy(), p.getFileName(),
                    p.getContentType(), p.getSize(), p.getStatus().name(), ReviewDto.from(p.getReview()),
                    p.getCreatedAt());
        }
    }

    public record ReviewRequest(
            @NotNull(message = "Decision is required") PrescriptionStatus decision,
            @Size(max = 500, message = "Notes are too long") String notes) {
    }

    public record StoredFile(byte[] content, String contentType, String fileName) {
    }
}
