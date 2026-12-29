package com.medloop.collection;

import com.medloop.pharmacies.PartnerVerificationStatus;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** Authorised medicine collection partner. A partner cannot be assigned work until an admin verifies it. */
@Document("collectionPartners")
public class CollectionPartner {

    @Id
    private String id;

    private String name;
    private String contactName;
    private String phone;
    private String email;
    private List<String> states = new ArrayList<>();
    private LocalDate authorisedUntil;
    private PartnerVerificationStatus verificationStatus = PartnerVerificationStatus.PENDING;
    private String rejectionReason;
    private String notes;
    private boolean demo = false;

    @CreatedDate
    private Instant createdAt;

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

    public String getContactName() {
        return contactName;
    }

    public void setContactName(String contactName) {
        this.contactName = contactName;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public List<String> getStates() {
        return states;
    }

    public void setStates(List<String> states) {
        this.states = states;
    }

    public LocalDate getAuthorisedUntil() {
        return authorisedUntil;
    }

    public void setAuthorisedUntil(LocalDate authorisedUntil) {
        this.authorisedUntil = authorisedUntil;
    }

    public PartnerVerificationStatus getVerificationStatus() {
        return verificationStatus;
    }

    public void setVerificationStatus(PartnerVerificationStatus verificationStatus) {
        this.verificationStatus = verificationStatus;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public void setRejectionReason(String rejectionReason) {
        this.rejectionReason = rejectionReason;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public boolean isDemo() {
        return demo;
    }

    public void setDemo(boolean demo) {
        this.demo = demo;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
