package com.medloop.rewards;

import com.medloop.rewards.RewardEnums.CatalogueCategory;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/** Rewards never include medicine purchases, medicine discounts or anything that rewards consuming medicines. */
@Document("rewardsCatalogue")
public class RewardCatalogueItem {

    @Id
    private String id;

    private String name;
    private String description;
    private String partnerName;
    private CatalogueCategory category;
    private int pointsCost;
    private int stock;
    private boolean active = true;
    private boolean demo = false;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getPartnerName() {
        return partnerName;
    }

    public void setPartnerName(String partnerName) {
        this.partnerName = partnerName;
    }

    public CatalogueCategory getCategory() {
        return category;
    }

    public void setCategory(CatalogueCategory category) {
        this.category = category;
    }

    public int getPointsCost() {
        return pointsCost;
    }

    public void setPointsCost(int pointsCost) {
        this.pointsCost = pointsCost;
    }

    public int getStock() {
        return stock;
    }

    public void setStock(int stock) {
        this.stock = stock;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public boolean isDemo() {
        return demo;
    }

    public void setDemo(boolean demo) {
        this.demo = demo;
    }
}
