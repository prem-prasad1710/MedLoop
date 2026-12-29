package com.medloop.analytics;

import com.medloop.households.HouseholdDtos.HouseholdDto;
import com.medloop.notifications.NotificationDtos.NotificationDto;
import com.medloop.orders.OrderDtos.OrderDto;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class AnalyticsDtos {

    private AnalyticsDtos() {
    }

    public record EnvironmentalImpact(long verifiedHandovers, long itemsDiverted, String methodologyNote) {
    }

    public record DashboardDto(String greetingName, HouseholdDto household, long totalMedicines, long expiringSoon,
                               long expired, long expiryUnknown, long pendingCollections, List<OrderDto> recentOrders,
                               List<NotificationDto> upcomingReminders, int impactPoints,
                               EnvironmentalImpact environmentalImpact) {
    }

    public record HouseholdAuditDto(String householdId, Instant generatedAt, long total, long expired,
                                    long expiringSoon, long safe, long unknown, long missingInfo, long needsReview,
                                    long collectionEligible, long collectionIneligible,
                                    List<String> recommendations, boolean auditCompletedThisMonth) {
    }

    public record AuditCompleteRequest(@NotBlank(message = "Household is required") String householdId) {
    }

    public record AuditCompleteResponse(HouseholdAuditDto audit, int pointsAwarded, int pointsBalance) {
    }

    public record Insight(String title, String description, String severity) {
    }

    public record WastePatterns(long frequentlyUnused, long repeatedExpiry, long duplicates, long missingExpiryCount,
                                Map<String, Long> categoriesExpiring) {
    }

    public record WasteInsightsDto(List<Insight> insights, WastePatterns patterns, String note) {
    }

    public record ImpactEstimate(long verifiedHandovers, long estimatedItemsDiverted,
                                 double estimatedWasteDivertedKg, String methodologyNote, boolean labelledAsEstimate) {
    }

    public record ImpactProfileDto(int points, int balance, long auditsCompleted, long handoversVerified,
                                   long collectionsVerified, long educationCompleted, long campaignsParticipated,
                                   ImpactEstimate environmentalEstimate) {
    }
}
