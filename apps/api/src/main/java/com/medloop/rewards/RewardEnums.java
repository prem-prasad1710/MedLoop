package com.medloop.rewards;

public final class RewardEnums {

    private RewardEnums() {
    }

    public enum EntryType { EARN, REDEEM, EXPIRE }

    public enum Reason {
        HOUSEHOLD_AUDIT,
        COLLECTION_VERIFIED,
        EDUCATION_COMPLETED,
        CAMPAIGN_PARTICIPATION,
        REDEMPTION
    }

    public enum CatalogueCategory { WELLNESS, ENVIRONMENT, DELIVERY_FEE, PARTNER_DISCOUNT }
}
