package com.medloop.delivery;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class DeliveryDtos {

    private DeliveryDtos() {
    }

    public record TimelineDto(String status, String label, String note, Instant at) {
    }

    public record ProofDto(String recipientName, String note, Instant confirmedAt) {
    }

    public record AssignmentDto(String id, String orderId, String orderNumber, String deliveryPartnerName,
                                String pickupAddress, String dropAddress, String recipientName, String recipientPhone,
                                String itemsSummary, String status, List<TimelineDto> timeline, ProofDto proof,
                                Instant assignedAt, Instant updatedAt, boolean demo) {
        public static AssignmentDto from(DeliveryAssignment a) {
            return new AssignmentDto(a.getId(), a.getOrderId(), a.getOrderNumber(), a.getDeliveryPartnerName(),
                    a.getPickupAddress(), a.getDropAddress(), a.getRecipientName(), a.getRecipientPhone(),
                    a.getItemsSummary(), a.getStatus().name(),
                    a.getTimeline().stream().map(t -> new TimelineDto(t.status(), t.label(), t.note(), t.at())).toList(),
                    a.getProof() == null ? null : new ProofDto(a.getProof().recipientName(), a.getProof().note(),
                            a.getProof().confirmedAt()),
                    a.getAssignedAt(), a.getUpdatedAt(), a.isDemo());
        }
    }

    /**
     * allowedNext values handled by the service: @NotBlank String status.
     * Delivery partners only perform logistics — they never decide medicine eligibility or redistribution.
     */
    public record StatusRequest(
            @NotBlank(message = "Status is required") String status,
            @Size(max = 300, message = "Note is too long") String note) {
    }

    public record ProofRequest(
            @NotBlank(message = "Recipient name is required") @Size(max = 100) String recipientName,
            @Size(max = 300, message = "Note is too long") String note,
            @Size(max = 80) String idempotencyKey) {
    }
}
