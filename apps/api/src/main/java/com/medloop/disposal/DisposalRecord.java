package com.medloop.disposal;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/** One verified disposal record per collection request. */
@Document("disposalOutcomes")
public class DisposalRecord {

    @Id
    private String id;

    @Indexed(unique = true)
    private String collectionId;

    private String householdId;
    private DisposalMethod method;
    private String facilityName;
    private String certificateRef;
    private String notes;
    private String verifiedBy;
    private Instant verifiedAt = Instant.now();

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getCollectionId() {
        return collectionId;
    }

    public void setCollectionId(String collectionId) {
        this.collectionId = collectionId;
    }

    public String getHouseholdId() {
        return householdId;
    }

    public void setHouseholdId(String householdId) {
        this.householdId = householdId;
    }

    public DisposalMethod getMethod() {
        return method;
    }

    public void setMethod(DisposalMethod method) {
        this.method = method;
    }

    public String getFacilityName() {
        return facilityName;
    }

    public void setFacilityName(String facilityName) {
        this.facilityName = facilityName;
    }

    public String getCertificateRef() {
        return certificateRef;
    }

    public void setCertificateRef(String certificateRef) {
        this.certificateRef = certificateRef;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public String getVerifiedBy() {
        return verifiedBy;
    }

    public void setVerifiedBy(String verifiedBy) {
        this.verifiedBy = verifiedBy;
    }

    public Instant getVerifiedAt() {
        return verifiedAt;
    }

    public void setVerifiedAt(Instant verifiedAt) {
        this.verifiedAt = verifiedAt;
    }
}
