package com.medloop.medicines;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/** Append-only lifecycle history for a household medicine record (the Medicine Lifecycle Passport). */
@Document("medicineEvents")
public class MedicineEvent {

    @Id
    private String id;

    @Indexed
    private String medicineId;

    private String householdId;

    private MedicineEventType type;
    private String label;
    private String detail;
    private String actorId;
    private String actorRole;
    private Instant occurredAt = Instant.now();

    public MedicineEvent() {
    }

    public MedicineEvent(String medicineId, String householdId, MedicineEventType type, String label, String detail,
                         String actorId, String actorRole) {
        this.medicineId = medicineId;
        this.householdId = householdId;
        this.type = type;
        this.label = label;
        this.detail = detail;
        this.actorId = actorId;
        this.actorRole = actorRole;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getMedicineId() {
        return medicineId;
    }

    public void setMedicineId(String medicineId) {
        this.medicineId = medicineId;
    }

    public String getHouseholdId() {
        return householdId;
    }

    public void setHouseholdId(String householdId) {
        this.householdId = householdId;
    }

    public MedicineEventType getType() {
        return type;
    }

    public void setType(MedicineEventType type) {
        this.type = type;
    }

    public String getLabel() {
        return label;
    }

    public void setLabel(String label) {
        this.label = label;
    }

    public String getDetail() {
        return detail;
    }

    public void setDetail(String detail) {
        this.detail = detail;
    }

    public String getActorId() {
        return actorId;
    }

    public void setActorId(String actorId) {
        this.actorId = actorId;
    }

    public String getActorRole() {
        return actorRole;
    }

    public void setActorRole(String actorRole) {
        this.actorRole = actorRole;
    }

    public Instant getOccurredAt() {
        return occurredAt;
    }

    public void setOccurredAt(Instant occurredAt) {
        this.occurredAt = occurredAt;
    }
}
