package com.medloop.collection;

import com.medloop.disposal.DisposalMethod;
import com.medloop.medicines.MedicineCategory;
import com.medloop.medicines.MedicineCondition;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class CollectionDtos {

    private CollectionDtos() {
    }

    public record ItemEligibility(String medicineId, boolean eligible, List<String> reasons, String handling) {
    }

    public record EligibilityResponse(boolean collectionEnabled, boolean regionSupported, String state,
                                      String regionNote, String rulesNote, List<ItemEligibility> items) {
    }

    public record ItemInput(
            @NotBlank(message = "Medicine is required") String medicineId,
            @NotNull(message = "Quantity is required") @Min(value = 1, message = "Quantity must be at least 1") Integer quantity,
            @NotNull(message = "Condition is required") MedicineCondition condition) {
    }

    public record CreateCollectionRequest(
            String householdId,
            @NotEmpty(message = "Select at least one medicine to hand over") @Valid List<ItemInput> items,
            @NotNull(message = "Pickup address is required") @Valid PickupAddress pickupAddress,
            @Size(max = 500, message = "Notes are too long") String notes) {
    }

    public record ScheduleRequest(
            @NotNull(message = "Choose a date") LocalDate scheduledFor,
            @NotBlank(message = "Choose a time slot") @Size(max = 60) String slot) {
    }

    public record HandoverRequest(
            @NotBlank(message = "Handover method is required") @Size(max = 40) String method,
            @Size(max = 300) String proofNote,
            @Size(max = 80) String idempotencyKey) {
    }

    public record ReceiveRequest(
            @NotBlank(message = "Facility name is required") @Size(max = 160) String facilityName) {
    }

    public record VerifyOutcomeRequest(
            @NotNull(message = "Disposal method is required") DisposalMethod method,
            @NotBlank(message = "Facility name is required") @Size(max = 160) String facilityName,
            @Size(max = 120) String certificateRef,
            @Size(max = 500) String notes) {
    }

    public record PartnerSummaryDto(String id, String name, String phone, boolean demo) {
    }

    public record PartnerDto(String id, String name, String contactName, String phone, String email,
                             List<String> states, LocalDate authorisedUntil, String verificationStatus,
                             boolean demo, String notes) {
        public static PartnerDto from(CollectionPartner p) {
            return new PartnerDto(p.getId(), p.getName(), p.getContactName(), p.getPhone(), p.getEmail(),
                    p.getStates(), p.getAuthorisedUntil(), p.getVerificationStatus().name(), p.isDemo(), p.getNotes());
        }
    }

    public record ItemDto(String medicineId, String medicineName, MedicineCategory category, int quantity,
                          String unit, MedicineCondition condition, boolean eligible, String handling,
                          List<String> reasons) {
        public static ItemDto from(CollectionItem i) {
            return new ItemDto(i.getMedicineId(), i.getMedicineName(), i.getCategory(), i.getQuantity(), i.getUnit(),
                    i.getCondition(), i.isEligible(), i.getHandling(), i.getReasons());
        }
    }

    public record OutcomeDto(DisposalMethod method, String facilityName, String certificateRef, String notes,
                             Instant verifiedAt, String verifiedBy) {
    }

    public record CollectionRequestDto(String id, String householdId, String requestedBy, List<ItemDto> items,
                                       CollectionStatus status, PartnerSummaryDto partner, PickupAddress pickupAddress,
                                       LocalDate scheduledFor, String scheduledSlot, OutcomeDto outcome, String notes,
                                       String rejectionReason, Instant createdAt, Instant updatedAt) {
        public static CollectionRequestDto from(CollectionRequest r) {
            PartnerSummaryDto partner = r.getPartnerId() == null ? null
                    : new PartnerSummaryDto(r.getPartnerId(), r.getPartnerName(), r.getPartnerPhone(), r.isPartnerDemo());
            OutcomeDto outcome = r.getOutcome() == null ? null : new OutcomeDto(r.getOutcome().method(),
                    r.getOutcome().facilityName(), r.getOutcome().certificateRef(), r.getOutcome().notes(),
                    r.getOutcome().verifiedAt(), r.getOutcome().verifiedBy());
            return new CollectionRequestDto(r.getId(), r.getHouseholdId(), r.getRequestedBy(),
                    r.getItems().stream().map(ItemDto::from).toList(), r.getStatus(), partner, r.getPickupAddress(),
                    r.getScheduledFor(), r.getScheduledSlot(), outcome, r.getNotes(), r.getRejectionReason(),
                    r.getCreatedAt(), r.getUpdatedAt());
        }
    }

    public record EventDto(String id, String type, String label, String detail, String actorRole, Instant createdAt) {
        public static EventDto from(CollectionEvent e) {
            return new EventDto(e.getId(), e.getType().name(), e.getLabel(), e.getDetail(), e.getActorRole(),
                    e.getCreatedAt());
        }
    }
}
