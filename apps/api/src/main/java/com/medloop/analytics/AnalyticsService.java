package com.medloop.analytics;

import com.medloop.analytics.AnalyticsDtos.AuditCompleteResponse;
import com.medloop.analytics.AnalyticsDtos.DashboardDto;
import com.medloop.analytics.AnalyticsDtos.EnvironmentalImpact;
import com.medloop.analytics.AnalyticsDtos.HouseholdAuditDto;
import com.medloop.analytics.AnalyticsDtos.ImpactEstimate;
import com.medloop.analytics.AnalyticsDtos.ImpactProfileDto;
import com.medloop.analytics.AnalyticsDtos.Insight;
import com.medloop.analytics.AnalyticsDtos.WasteInsightsDto;
import com.medloop.analytics.AnalyticsDtos.WastePatterns;
import com.medloop.collection.CollectionRequest;
import com.medloop.collection.CollectionRequestRepository;
import com.medloop.collection.CollectionService;
import com.medloop.collection.CollectionStatus;
import com.medloop.common.AppClock;
import com.medloop.households.HouseholdService;
import com.medloop.medicines.ExpiryCalculator;
import com.medloop.medicines.ExpiryStatus;
import com.medloop.medicines.Medicine;
import com.medloop.medicines.MedicineRepository;
import com.medloop.notifications.NotificationService;
import com.medloop.orders.OrderDtos.OrderDto;
import com.medloop.orders.OrderRepository;
import com.medloop.rewards.RewardEnums;
import com.medloop.rewards.RewardLedgerRepository;
import com.medloop.rewards.RewardsDtos.BalanceDto;
import com.medloop.rewards.RewardsService;
import com.medloop.users.User;
import com.medloop.users.UserRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class AnalyticsService {

    public static final String HANDOVER_METHODOLOGY =
            "Counts only collection requests whose final handling outcome was verified by operations. "
                    + "Items handed over but not yet verified are excluded.";

    public static final String WASTE_ESTIMATE_METHODOLOGY =
            "Illustrative estimate only: assumes an average pack weight of 12 g per unit across verified disposal outcomes. "
                    + "This is not a measured environmental result and the methodology is pending external review.";

    private static final double GRAMS_PER_UNIT = 12.0;
    private static final List<CollectionStatus> HANDED_OVER_STATUSES = List.of(
            CollectionStatus.COLLECTED, CollectionStatus.RECEIVED_AT_FACILITY, CollectionStatus.OUTCOME_VERIFIED);
    private static final List<CollectionStatus> PENDING_STATUSES = List.of(
            CollectionStatus.SUBMITTED, CollectionStatus.ELIGIBILITY_REVIEW, CollectionStatus.PENDING_PARTNER,
            CollectionStatus.PARTNER_ASSIGNED, CollectionStatus.SCHEDULED);

    private final MedicineRepository medicineRepository;
    private final HouseholdService householdService;
    private final CollectionRequestRepository collectionRequestRepository;
    private final CollectionService collectionService;
    private final OrderRepository orderRepository;
    private final NotificationService notificationService;
    private final RewardsService rewardsService;
    private final RewardLedgerRepository ledgerRepository;
    private final UserRepository userRepository;

    public AnalyticsService(MedicineRepository medicineRepository, HouseholdService householdService,
                            CollectionRequestRepository collectionRequestRepository, CollectionService collectionService,
                            OrderRepository orderRepository, NotificationService notificationService,
                            RewardsService rewardsService, RewardLedgerRepository ledgerRepository,
                            UserRepository userRepository) {
        this.medicineRepository = medicineRepository;
        this.householdService = householdService;
        this.collectionRequestRepository = collectionRequestRepository;
        this.collectionService = collectionService;
        this.orderRepository = orderRepository;
        this.notificationService = notificationService;
        this.rewardsService = rewardsService;
        this.ledgerRepository = ledgerRepository;
        this.userRepository = userRepository;
    }

    public DashboardDto dashboard(String userId, String householdId) {
        User user = userRepository.findById(userId).orElseThrow();
        String householdKey = householdService.resolveHouseholdId(householdId, userId);
        List<Medicine> meds = activeMedicines(householdKey);
        LocalDate today = AppClock.today();
        long expired = count(meds, today, ExpiryStatus.EXPIRED);
        long soon = count(meds, today, ExpiryStatus.EXPIRING_SOON);
        long unknown = count(meds, today, ExpiryStatus.UNKNOWN);
        long pending = collectionRequestRepository.countByHouseholdIdAndStatusIn(householdKey, PENDING_STATUSES);
        long verifiedHandovers = collectionRequestRepository.countByHouseholdIdAndStatusIn(householdKey,
                List.of(CollectionStatus.OUTCOME_VERIFIED));
        long itemsDiverted = collectionRequestRepository.findByHouseholdIdAndStatus(householdKey, CollectionStatus.OUTCOME_VERIFIED)
                .stream().flatMap(r -> r.getItems().stream()).mapToLong(i -> i.getQuantity()).sum();
        String greetingName = user.getFullName() == null ? "there" : user.getFullName().trim().split("\\s+")[0];
        return new DashboardDto(greetingName, householdService.get(householdKey, userId), meds.size(), soon, expired,
                unknown, pending,
                orderRepository.findByConsumerIdOrderByPlacedAtDesc(userId).stream().limit(3).map(OrderDto::from).toList(),
                notificationService.list(userId, true).stream().limit(5).toList(),
                rewardsService.balance(userId).balance(),
                new EnvironmentalImpact(verifiedHandovers, itemsDiverted, HANDOVER_METHODOLOGY));
    }

    public HouseholdAuditDto householdAudit(String userId, String householdId) {
        String householdKey = householdService.resolveHouseholdId(householdId, userId);
        return buildAudit(householdKey, userId);
    }

    public AuditCompleteResponse completeAudit(String userId, String householdId) {
        String householdKey = householdService.resolveHouseholdId(householdId, userId);
        householdService.requireWriteAccess(householdKey, userId);
        String reference = "household-audit:" + householdKey + ":" + YearMonth.now(AppClock.ZONE);
        var award = rewardsService.award(userId, RewardEnums.Reason.HOUSEHOLD_AUDIT, RewardsService.POINTS_HOUSEHOLD_AUDIT,
                reference, "Completed the monthly household medicine audit");
        return new AuditCompleteResponse(buildAudit(householdKey, userId), award.points(),
                rewardsService.balance(userId).balance());
    }

    private HouseholdAuditDto buildAudit(String householdKey, String userId) {
        List<Medicine> meds = activeMedicines(householdKey);
        LocalDate today = AppClock.today();
        long expired = count(meds, today, ExpiryStatus.EXPIRED);
        long soon = count(meds, today, ExpiryStatus.EXPIRING_SOON);
        long safe = count(meds, today, ExpiryStatus.SAFE);
        long unknown = count(meds, today, ExpiryStatus.UNKNOWN);
        long missingInfo = meds.stream().filter(m -> m.getExpiryDate() == null || isBlank(m.getStrength())
                || isBlank(m.getDosageForm())).count();
        long needsReview = meds.stream().filter(m -> {
            ExpiryStatus s = ExpiryCalculator.status(m.getExpiryDate(), today);
            return s == ExpiryStatus.EXPIRING_SOON || s == ExpiryStatus.UNKNOWN || !m.isDetailsConfirmed();
        }).count();
        long eligible = meds.stream().filter(m -> collectionService.isEligibleForStandardCollection(m.getCategory())).count();
        long ineligible = meds.size() - eligible;

        List<String> recommendations = new ArrayList<>();
        if (meds.isEmpty()) {
            recommendations.add("Add your household medicines to start tracking expiry dates and planning safe collection.");
        }
        if (expired > 0) {
            recommendations.add("Move " + expired + " expired medicine" + (expired == 1 ? "" : "s")
                    + " out of reach of children. Register them for safe collection where an authorised partner is available.");
        }
        if (soon > 0) {
            recommendations.add(soon + " medicine" + (soon == 1 ? " expires" : "s expire")
                    + " within 30 days. Check whether you will finish them and contact a pharmacist if you are unsure.");
        }
        if (unknown > 0) {
            recommendations.add("Record expiry dates from the original packaging for " + unknown
                    + " medicine" + (unknown == 1 ? "" : "s") + " with missing expiry information.");
        }
        long duplicates = duplicateExtras(meds);
        if (duplicates > 0) {
            recommendations.add("You have " + duplicates + " duplicate medicine record" + (duplicates == 1 ? "" : "s")
                    + " in the cabinet. Check what you already have before buying more.");
        }
        if (missingInfo > 0) {
            recommendations.add("Complete strength, dosage form and expiry details for " + missingInfo
                    + " item" + (missingInfo == 1 ? "" : "s") + " to improve the accuracy of your cabinet.");
        }
        recommendations.add("Keep medicines in their original packaging with the storage instructions readable, and contact a pharmacist if you have questions.");
        String reference = "household-audit:" + householdKey + ":" + YearMonth.now(AppClock.ZONE);
        boolean completed = ledgerRepository.existsByUserIdAndReferenceAndType(userId, reference, RewardEnums.EntryType.EARN);
        return new HouseholdAuditDto(householdKey, Instant.now(), meds.size(), expired, soon, safe, unknown,
                missingInfo, needsReview, eligible, ineligible, recommendations, completed);
    }

    public WasteInsightsDto wasteInsights(String userId, String householdId) {
        String householdKey = householdService.resolveHouseholdId(householdId, userId);
        List<Medicine> meds = activeMedicines(householdKey);
        LocalDate today = AppClock.today();
        long duplicates = duplicateExtras(meds);
        long missingExpiry = meds.stream().filter(m -> m.getExpiryDate() == null).count();
        long bulkItems = meds.stream().filter(m -> m.getQuantity() >= 3).count();
        Map<String, Long> categoriesExpiring = new LinkedHashMap<>();
        for (Medicine m : meds) {
            ExpiryStatus s = ExpiryCalculator.status(m.getExpiryDate(), today);
            if (s == ExpiryStatus.EXPIRED || s == ExpiryStatus.EXPIRING_SOON) {
                categoriesExpiring.merge(m.getCategory().name(), 1L, Long::sum);
            }
        }
        long repeatedExpiry = categoriesExpiring.size();

        List<Insight> insights = new ArrayList<>();
        if (duplicates > 0) {
            insights.add(new Insight("Duplicate medicines in your cabinet",
                    "Several records share the same medicine name. Consolidating them helps you avoid buying more of what you already have.",
                    "ATTENTION"));
        }
        if (missingExpiry > 0) {
            insights.add(new Insight("Expiry dates missing",
                    missingExpiry + " medicine record" + (missingExpiry == 1 ? " has" : "s have")
                            + " no expiry date, so MedLoop cannot remind you before they expire.",
                    "ATTENTION"));
        }
        if (bulkItems > 0) {
            insights.add(new Insight("Larger quantities stored",
                    bulkItems + " item" + (bulkItems == 1 ? " is" : "s are") + " stored in quantities of 3 or more. Consider buying smaller packs that match your household's expected use.",
                    "TIP"));
        }
        if (repeatedExpiry > 0) {
            insights.add(new Insight("Medicines expiring in " + repeatedExpiry + " categor" + (repeatedExpiry == 1 ? "y" : "ies"),
                    "You have expired or soon-expiring items across " + repeatedExpiry
                            + " categor" + (repeatedExpiry == 1 ? "y" : "ies") + ". A short monthly cabinet review can prevent repeats.",
                    "INFO"));
        }
        if (insights.isEmpty()) {
            insights.add(new Insight("Your cabinet looks well organised",
                    "No duplication or missing expiry patterns detected. Keep reviewing your cabinet every month.",
                    "INFO"));
        }
        insights.add(new Insight("Buy only what you need",
                "Purchasing medicines against a prescription and in quantities you expect to finish reduces waste. This is general inventory guidance, not treatment advice.",
                "TIP"));
        return new WasteInsightsDto(insights,
                new WastePatterns(bulkItems, repeatedExpiry, duplicates, missingExpiry, categoriesExpiring),
                "Insights are derived from your cabinet records only. MedLoop does not track how medicines are consumed and does not give treatment advice.");
    }

    public ImpactProfileDto impactProfile(String userId) {
        BalanceDto balance = rewardsService.balance(userId);
        long audits = ledgerRepository.countByUserIdAndReasonAndType(userId, RewardEnums.Reason.HOUSEHOLD_AUDIT, RewardEnums.EntryType.EARN);
        long collectionsVerified = ledgerRepository.countByUserIdAndReasonAndType(userId, RewardEnums.Reason.COLLECTION_VERIFIED, RewardEnums.EntryType.EARN);
        long education = ledgerRepository.countByUserIdAndReasonAndType(userId, RewardEnums.Reason.EDUCATION_COMPLETED, RewardEnums.EntryType.EARN);
        long campaigns = ledgerRepository.countByUserIdAndReasonAndType(userId, RewardEnums.Reason.CAMPAIGN_PARTICIPATION, RewardEnums.EntryType.EARN);
        long handovers = collectionRequestRepository.countByRequestedByAndStatusIn(userId, HANDED_OVER_STATUSES);
        long itemsDiverted = collectionRequestRepository.findByRequestedByAndStatus(userId, CollectionStatus.OUTCOME_VERIFIED)
                .stream().flatMap(r -> r.getItems().stream()).mapToLong(i -> i.getQuantity()).sum();
        double kg = Math.round(itemsDiverted * GRAMS_PER_UNIT) / 1000.0;
        return new ImpactProfileDto(balance.lifetimeEarned(), balance.balance(), audits, handovers, collectionsVerified,
                education, campaigns,
                new ImpactEstimate(collectionsVerified, itemsDiverted, kg, WASTE_ESTIMATE_METHODOLOGY, true));
    }

    private List<Medicine> activeMedicines(String householdId) {
        return medicineRepository.findByHouseholdIdAndRecordStatus(householdId, Medicine.RecordStatus.ACTIVE).stream()
                .filter(m -> !m.isHandedOver()).toList();
    }

    private long count(List<Medicine> meds, LocalDate today, ExpiryStatus status) {
        return meds.stream().filter(m -> ExpiryCalculator.status(m.getExpiryDate(), today) == status).count();
    }

    private long duplicateExtras(List<Medicine> meds) {
        Map<String, Long> counts = new LinkedHashMap<>();
        for (Medicine m : meds) {
            String key = m.getName() == null ? "" : m.getName().trim().toLowerCase(Locale.ROOT);
            counts.merge(key, 1L, Long::sum);
        }
        return counts.values().stream().filter(c -> c > 1).mapToLong(c -> c - 1).sum();
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
