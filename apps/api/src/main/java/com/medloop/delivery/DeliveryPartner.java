package com.medloop.delivery;

import com.medloop.pharmacies.PartnerVerificationStatus;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Document("deliveryPartners")
public class DeliveryPartner {

    @Id
    private String id;

    private String name;
    private String contactName;
    private String phone;
    private String email;
    private String vehicleType;
    private List<String> serviceStates = new ArrayList<>();
    private PartnerVerificationStatus verificationStatus = PartnerVerificationStatus.PENDING;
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

    public String getVehicleType() {
        return vehicleType;
    }

    public void setVehicleType(String vehicleType) {
        this.vehicleType = vehicleType;
    }

    public List<String> getServiceStates() {
        return serviceStates;
    }

    public void setServiceStates(List<String> serviceStates) {
        this.serviceStates = serviceStates;
    }

    public PartnerVerificationStatus getVerificationStatus() {
        return verificationStatus;
    }

    public void setVerificationStatus(PartnerVerificationStatus verificationStatus) {
        this.verificationStatus = verificationStatus;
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
