package com.medloop.rewards;

import com.medloop.rewards.RewardEnums.CatalogueCategory;
import com.medloop.rewards.RewardEnums.EntryType;
import com.medloop.rewards.RewardEnums.Reason;
import jakarta.validation.constraints.NotBlank;

import java.time.Instant;

public final class RewardsDtos {

    private RewardsDtos() {
    }

    public record BalanceDto(int balance, int lifetimeEarned, int lifetimeRedeemed) {
    }

    public record LedgerEntryDto(String id, EntryType type, int points, Reason reason, String reference,
                                 String description, Instant createdAt, Instant expiresAt) {
        public static LedgerEntryDto from(RewardLedgerEntry e) {
            return new LedgerEntryDto(e.getId(), e.getType(), e.getPoints(), e.getReason(), e.getReference(),
                    e.getDescription(), e.getCreatedAt(), e.getExpiresAt());
        }
    }

    public record CatalogueItemDto(String id, String name, String description, String partnerName,
                                   CatalogueCategory category, int pointsCost, int stock, boolean active,
                                   boolean demo) {
        public static CatalogueItemDto from(RewardCatalogueItem i) {
            return new CatalogueItemDto(i.getId(), i.getName(), i.getDescription(), i.getPartnerName(),
                    i.getCategory(), i.getPointsCost(), i.getStock(), i.isActive(), i.isDemo());
        }
    }

    public record RedemptionDto(String id, String rewardId, String rewardName, int pointsSpent, String code,
                                String status, boolean demo, Instant createdAt) {
        public static RedemptionDto from(RewardRedemption r) {
            return new RedemptionDto(r.getId(), r.getRewardId(), r.getRewardName(), r.getPointsSpent(), r.getCode(),
                    r.getStatus(), r.isDemo(), r.getCreatedAt());
        }
    }

    public record RedeemRequest(@NotBlank(message = "Choose a reward to redeem") String rewardId) {
    }

    public record RedeemResponse(RedemptionDto redemption, BalanceDto balance) {
    }

    public record AwardResult(boolean awarded, int points, String message) {
    }
}
