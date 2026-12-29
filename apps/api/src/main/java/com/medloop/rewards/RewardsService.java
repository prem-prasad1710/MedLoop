package com.medloop.rewards;

import com.medloop.common.ApiException;
import com.medloop.common.PageResponse;
import com.medloop.config.ComplianceService;
import com.medloop.notifications.NotificationService;
import com.medloop.notifications.NotificationType;
import com.medloop.rewards.RewardEnums.CatalogueCategory;
import com.medloop.rewards.RewardEnums.EntryType;
import com.medloop.rewards.RewardEnums.Reason;
import com.medloop.rewards.RewardsDtos.AwardResult;
import com.medloop.rewards.RewardsDtos.BalanceDto;
import com.medloop.rewards.RewardsDtos.CatalogueItemDto;
import com.medloop.rewards.RewardsDtos.LedgerEntryDto;
import com.medloop.rewards.RewardsDtos.RedeemResponse;
import com.medloop.rewards.RewardsDtos.RedemptionDto;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class RewardsService {

    /** Earning rules. Points reward responsible behaviour only — never purchases or medicine consumption. */
    public static final int POINTS_HOUSEHOLD_AUDIT = 20;
    public static final int POINTS_COLLECTION_VERIFIED = 50;
    public static final int POINTS_EDUCATION_COMPLETED = 10;
    public static final int POINTS_CAMPAIGN_PARTICIPATION = 15;

    private static final Duration POINTS_VALIDITY = Duration.ofDays(730);

    private final RewardLedgerRepository ledgerRepository;
    private final RewardCatalogueRepository catalogueRepository;
    private final RewardRedemptionRepository redemptionRepository;
    private final ComplianceService complianceService;
    private final NotificationService notificationService;
    private final SecureRandom random = new SecureRandom();

    public RewardsService(RewardLedgerRepository ledgerRepository, RewardCatalogueRepository catalogueRepository,
                          RewardRedemptionRepository redemptionRepository, ComplianceService complianceService,
                          NotificationService notificationService) {
        this.ledgerRepository = ledgerRepository;
        this.catalogueRepository = catalogueRepository;
        this.redemptionRepository = redemptionRepository;
        this.complianceService = complianceService;
        this.notificationService = notificationService;
    }

    public BalanceDto balance(String userId) {
        Instant now = Instant.now();
        int balance = 0;
        int earned = 0;
        int redeemed = 0;
        for (RewardLedgerEntry e : ledgerRepository.findByUserId(userId)) {
            boolean expired = e.getExpiresAt() != null && e.getExpiresAt().isBefore(now);
            if (e.getPoints() > 0) {
                earned += e.getPoints();
            } else {
                redeemed += -e.getPoints();
            }
            if (!expired) {
                balance += e.getPoints();
            }
        }
        return new BalanceDto(Math.max(balance, 0), earned, redeemed);
    }

    /**
     * Awards points for a verified event. Idempotent per (user, reference, reason): repeated calls or
     * concurrent duplicates never award twice (checked plus unique compound index).
     */
    public AwardResult award(String userId, Reason reason, int points, String reference, String description) {
        if (!complianceService.get().isRewardsEnabled()) {
            return new AwardResult(false, 0, "Rewards are currently disabled");
        }
        if (points <= 0 || ledgerRepository.existsByUserIdAndReferenceAndType(userId, reference, EntryType.EARN)) {
            return new AwardResult(false, 0, "Points already awarded for this activity");
        }
        RewardLedgerEntry entry = new RewardLedgerEntry();
        entry.setUserId(userId);
        entry.setType(EntryType.EARN);
        entry.setPoints(points);
        entry.setReason(reason);
        entry.setReference(reference);
        entry.setDescription(description);
        entry.setCreatedAt(Instant.now());
        entry.setExpiresAt(Instant.now().plus(POINTS_VALIDITY));
        try {
            ledgerRepository.save(entry);
        } catch (DuplicateKeyException ex) {
            return new AwardResult(false, 0, "Points already awarded for this activity");
        }
        notificationService.notifyUser(userId, NotificationType.REWARD,
                "You earned " + points + " Impact Points", description + ". Thank you for choosing the responsible option.",
                null, null, null, null, "reward:" + reference + ":" + userId);
        return new AwardResult(true, points, "Awarded " + points + " Impact Points");
    }

    public PageResponse<LedgerEntryDto> transactions(String userId, int page, int size) {
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        return PageResponse.of(ledgerRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable), LedgerEntryDto::from);
    }

    public List<CatalogueItemDto> catalogue() {
        return catalogueRepository.findByActiveTrueOrderByPointsCostAsc().stream()
                .map(CatalogueItemDto::from).toList();
    }

    public List<RedemptionDto> redemptions(String userId) {
        return redemptionRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(RedemptionDto::from).toList();
    }

    public RedeemResponse redeem(String userId, String rewardId, String idempotencyKey) {
        if (!complianceService.get().isRewardsEnabled()) {
            throw ApiException.unprocessable("REWARDS_DISABLED", "Rewards are currently unavailable");
        }
        String scopedKey = (idempotencyKey == null || idempotencyKey.isBlank()) ? null : userId + ":" + idempotencyKey.trim();
        if (scopedKey != null) {
            var existing = redemptionRepository.findByIdempotencyKey(scopedKey);
            if (existing.isPresent()) {
                return new RedeemResponse(RedemptionDto.from(existing.get()), balance(userId));
            }
        }
        RewardCatalogueItem item = catalogueRepository.findById(rewardId)
                .filter(RewardCatalogueItem::isActive)
                .orElseThrow(() -> ApiException.notFound("Reward"));
        BalanceDto current = balance(userId);
        if (current.balance() < item.getPointsCost()) {
            throw ApiException.unprocessable("INSUFFICIENT_POINTS",
                    "You need " + (item.getPointsCost() - current.balance()) + " more Impact Points for this reward");
        }
        if (item.getStock() <= 0) {
            throw ApiException.conflict("OUT_OF_STOCK", "This reward is currently out of stock");
        }

        String redemptionId = UUID.randomUUID().toString().replace("-", "");
        item.setStock(item.getStock() - 1);
        catalogueRepository.save(item);

        RewardRedemption redemption = new RewardRedemption();
        redemption.setId(redemptionId);
        redemption.setUserId(userId);
        redemption.setRewardId(item.getId());
        redemption.setRewardName(item.getName());
        redemption.setPointsSpent(item.getPointsCost());
        redemption.setCode("MED-" + String.format("%06d", random.nextInt(1_000_000)));
        redemption.setIdempotencyKey(scopedKey);
        redemption.setDemo(item.isDemo());
        redemption.setCreatedAt(Instant.now());

        RewardLedgerEntry debit = new RewardLedgerEntry();
        debit.setUserId(userId);
        debit.setType(EntryType.REDEEM);
        debit.setPoints(-item.getPointsCost());
        debit.setReason(Reason.REDEMPTION);
        debit.setReference("redemption:" + redemptionId);
        debit.setDescription("Redeemed: " + item.getName());
        debit.setCreatedAt(Instant.now());
        try {
            redemptionRepository.save(redemption);
            ledgerRepository.save(debit);
        } catch (DuplicateKeyException ex) {
            // Idempotency key raced with another request: return the redemption that won.
            RewardRedemption winner = scopedKey == null ? null
                    : redemptionRepository.findByIdempotencyKey(scopedKey).orElse(null);
            if (winner != null) {
                return new RedeemResponse(RedemptionDto.from(winner), balance(userId));
            }
            throw ApiException.conflict("REDEMPTION_CONFLICT", "Please try redeeming again");
        }
        return new RedeemResponse(RedemptionDto.from(redemption), balance(userId));
    }
}
