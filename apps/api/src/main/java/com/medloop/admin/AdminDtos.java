package com.medloop.admin;

import com.medloop.collection.CollectionDtos.CollectionRequestDto;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class AdminDtos {

    private AdminDtos() {
    }

    public record PartnerItemDto(String type, String id, String name, String contactName, String phone, String email,
                                 List<String> states, String licenceNumber, String licenceType, LocalDate licenceExpiry,
                                 LocalDate authorisedUntil, String verificationStatus, String rejectionReason,
                                 String notes, boolean demo, Instant createdAt) {
    }

    public record PartnersResponse(String type, List<PartnerItemDto> items) {
    }

    public record VerifyPartnerRequest(
            @NotBlank(message = "Partner type is required") String type,
            @NotBlank(message = "Decision is required") String decision,
            @Size(max = 300, message = "Reason is too long") String reason,
            LocalDate licenceVerifiedUntil) {
    }

    public record UserStatusRequest(
            @NotNull(message = "enabled is required") Boolean enabled,
            @Size(max = 300, message = "Reason is too long") String reason) {
    }

    public record AdminDashboardDto(long totalUsers, long activeHouseholds, long medicineRecords,
                                    long collectionRequests, long verifiedHandovers, long activePharmacyPartners,
                                    long pendingPartnerVerifications, long orders, long rewardTransactions,
                                    List<CollectionRequestDto> recentCollections, List<PartnerItemDto> pendingPartners) {
    }

    public record ComplianceDto(boolean collectionEnabled, List<String> collectionEnabledStates,
                                boolean pharmacyOrdersEnabled, boolean rewardsEnabled, boolean ocrEnabled,
                                boolean prescriptionEnforcementEnabled, boolean demoMode, Instant updatedAt,
                                String updatedBy) {
    }

    public record ComplianceUpdateRequest(boolean collectionEnabled, List<String> collectionEnabledStates,
                                          boolean pharmacyOrdersEnabled, boolean rewardsEnabled, boolean ocrEnabled,
                                          boolean prescriptionEnforcementEnabled) {
    }
}
