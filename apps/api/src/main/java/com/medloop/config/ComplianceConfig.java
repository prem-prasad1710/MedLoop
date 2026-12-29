package com.medloop.config;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Runtime compliance gates. Features stay disabled in locations where authorised
 * partners or approvals are unavailable. Managed by SUPER_ADMIN and audited.
 */
@Document("complianceConfig")
public class ComplianceConfig {

    public static final String DEFAULT_ID = "default";

    @Id
    private String id = DEFAULT_ID;
    private boolean collectionEnabled = true;
    private List<String> collectionEnabledStates = new ArrayList<>();
    private boolean pharmacyOrdersEnabled = true;
    private boolean rewardsEnabled = true;
    private boolean ocrEnabled = true;
    private boolean prescriptionEnforcementEnabled = true;
    private Instant updatedAt;
    private String updatedBy;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public boolean isCollectionEnabled() {
        return collectionEnabled;
    }

    public void setCollectionEnabled(boolean collectionEnabled) {
        this.collectionEnabled = collectionEnabled;
    }

    public List<String> getCollectionEnabledStates() {
        return collectionEnabledStates;
    }

    public void setCollectionEnabledStates(List<String> collectionEnabledStates) {
        this.collectionEnabledStates = collectionEnabledStates;
    }

    public boolean isPharmacyOrdersEnabled() {
        return pharmacyOrdersEnabled;
    }

    public void setPharmacyOrdersEnabled(boolean pharmacyOrdersEnabled) {
        this.pharmacyOrdersEnabled = pharmacyOrdersEnabled;
    }

    public boolean isRewardsEnabled() {
        return rewardsEnabled;
    }

    public void setRewardsEnabled(boolean rewardsEnabled) {
        this.rewardsEnabled = rewardsEnabled;
    }

    public boolean isOcrEnabled() {
        return ocrEnabled;
    }

    public void setOcrEnabled(boolean ocrEnabled) {
        this.ocrEnabled = ocrEnabled;
    }

    public boolean isPrescriptionEnforcementEnabled() {
        return prescriptionEnforcementEnabled;
    }

    public void setPrescriptionEnforcementEnabled(boolean prescriptionEnforcementEnabled) {
        this.prescriptionEnforcementEnabled = prescriptionEnforcementEnabled;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    public String getUpdatedBy() {
        return updatedBy;
    }

    public void setUpdatedBy(String updatedBy) {
        this.updatedBy = updatedBy;
    }
}
