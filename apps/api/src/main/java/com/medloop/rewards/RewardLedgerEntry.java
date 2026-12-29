package com.medloop.rewards;

import com.medloop.rewards.RewardEnums.EntryType;
import com.medloop.rewards.RewardEnums.Reason;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/** Append-only points ledger. The unique compound index makes awarding the same event twice impossible. */
@Document("rewardsLedger")
@CompoundIndex(name = "ledger_user_ref_type_idx", def = "{'userId': 1, 'reference': 1, 'type': 1}", unique = true)
public class RewardLedgerEntry {

    @Id
    private String id;

    @Indexed
    private String userId;

    private EntryType type;
    private int points;
    private Reason reason;
    private String reference;
    private String description;
    private Instant createdAt = Instant.now();
    private Instant expiresAt;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getUserId() {
        return userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public EntryType getType() {
        return type;
    }

    public void setType(EntryType type) {
        this.type = type;
    }

    public int getPoints() {
        return points;
    }

    public void setPoints(int points) {
        this.points = points;
    }

    public Reason getReason() {
        return reason;
    }

    public void setReason(Reason reason) {
        this.reason = reason;
    }

    public String getReference() {
        return reference;
    }

    public void setReference(String reference) {
        this.reference = reference;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public void setExpiresAt(Instant expiresAt) {
        this.expiresAt = expiresAt;
    }
}
