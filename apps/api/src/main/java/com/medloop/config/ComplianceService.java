package com.medloop.config;

import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
public class ComplianceService {

    private final ComplianceConfigRepository repository;
    private final AppProperties properties;

    public ComplianceService(ComplianceConfigRepository repository, AppProperties properties) {
        this.repository = repository;
        this.properties = properties;
    }

    /** Returns the persisted compliance gates, creating defaults from configuration on first access. */
    public ComplianceConfig get() {
        return repository.findById(ComplianceConfig.DEFAULT_ID).orElseGet(this::createDefault);
    }

    private ComplianceConfig createDefault() {
        ComplianceConfig config = new ComplianceConfig();
        config.setCollectionEnabled(true);
        config.setCollectionEnabledStates(new ArrayList<>(properties.getDefaultCollectionStates()));
        config.setUpdatedAt(Instant.now());
        config.setUpdatedBy("system");
        return repository.save(config);
    }

    public boolean isStateSupportedForCollection(String state) {
        ComplianceConfig config = get();
        if (!config.isCollectionEnabled()) {
            return false;
        }
        if (state == null) {
            return false;
        }
        return config.getCollectionEnabledStates().stream().anyMatch(s -> s.equalsIgnoreCase(state.trim()));
    }

    public ComplianceConfig update(ComplianceConfig next, String actorEmail) {
        ComplianceConfig existing = get();
        existing.setCollectionEnabled(next.isCollectionEnabled());
        existing.setCollectionEnabledStates(next.getCollectionEnabledStates() == null
                ? new ArrayList<>() : new ArrayList<>(next.getCollectionEnabledStates()));
        existing.setPharmacyOrdersEnabled(next.isPharmacyOrdersEnabled());
        existing.setRewardsEnabled(next.isRewardsEnabled());
        existing.setOcrEnabled(next.isOcrEnabled());
        existing.setPrescriptionEnforcementEnabled(next.isPrescriptionEnforcementEnabled());
        existing.setUpdatedAt(Instant.now());
        existing.setUpdatedBy(actorEmail);
        return repository.save(existing);
    }

    public List<String> enabledStates() {
        return get().getCollectionEnabledStates();
    }
}
