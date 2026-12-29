package com.medloop.medicines;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class MedicineDtos {

    private MedicineDtos() {
    }

    public record MedicineDto(
            String id,
            String householdId,
            String name,
            String brand,
            String manufacturer,
            String strength,
            String dosageForm,
            String batchNumber,
            LocalDate manufacturingDate,
            LocalDate expiryDate,
            int quantity,
            String unit,
            MedicineCategory category,
            Boolean prescriptionRequired,
            String storageNotes,
            String notes,
            String assignedMemberId,
            String assignedMemberName,
            String imageUrl,
            boolean demo,
            ExpiryStatus expiryStatus,
            Long daysToExpiry,
            boolean detailsConfirmed,
            boolean handedOver,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static MedicineDto from(Medicine m, LocalDate today, String assignedMemberName) {
            ExpiryStatus status = m.getRecordStatus() == Medicine.RecordStatus.REMOVED
                    ? ExpiryStatus.REMOVED
                    : ExpiryCalculator.status(m.getExpiryDate(), today);
            return new MedicineDto(m.getId(), m.getHouseholdId(), m.getName(), m.getBrand(), m.getManufacturer(),
                    m.getStrength(), m.getDosageForm(), m.getBatchNumber(), m.getManufacturingDate(), m.getExpiryDate(),
                    m.getQuantity(), m.getUnit(), m.getCategory(), m.getPrescriptionRequired(), m.getStorageNotes(),
                    m.getNotes(), m.getAssignedMemberId(), assignedMemberName, m.getImageUrl(), m.isDemo(), status,
                    ExpiryCalculator.daysToExpiry(m.getExpiryDate(), today), m.isDetailsConfirmed(), m.isHandedOver(),
                    m.getCreatedAt(), m.getUpdatedAt());
        }
    }

    public record MedicineRequest(
            String householdId,
            @NotBlank(message = "Medicine name is required")
            @Size(max = 120, message = "Name is too long") String name,
            @Size(max = 80, message = "Brand is too long") String brand,
            @Size(max = 120, message = "Manufacturer is too long") String manufacturer,
            @Size(max = 40, message = "Strength is too long") String strength,
            @Size(max = 40, message = "Dosage form is too long") String dosageForm,
            @Size(max = 60, message = "Batch number is too long") String batchNumber,
            LocalDate manufacturingDate,
            LocalDate expiryDate,
            @NotNull(message = "Quantity is required")
            @Min(value = 1, message = "Quantity must be at least 1")
            @Max(value = 10000, message = "Quantity is too large") Integer quantity,
            @Size(max = 24, message = "Unit is too long") String unit,
            @NotNull(message = "Category is required") MedicineCategory category,
            Boolean prescriptionRequired,
            @Size(max = 300, message = "Storage notes are too long") String storageNotes,
            @Size(max = 500, message = "Notes are too long") String notes,
            String assignedMemberId,
            @Size(max = 500, message = "Image URL is too long") String imageUrl,
            Boolean detailsConfirmed
    ) {
    }

    public record PassportEventDto(String id, String type, String label, String detail, String actorRole,
                                   Instant occurredAt) {
        public static PassportEventDto from(MedicineEvent e) {
            return new PassportEventDto(e.getId(), e.getType().name(), e.getLabel(), e.getDetail(), e.getActorRole(),
                    e.getOccurredAt());
        }
    }

    public record PassportDto(String medicineId, String medicineName, List<PassportEventDto> events) {
    }

    public record ExpirySummaryDto(long expired, long expiringSoon, long safe, long unknown, long total) {
    }
}
