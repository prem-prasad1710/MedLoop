package com.medloop.collection;

import com.medloop.medicines.MedicineCategory;
import com.medloop.medicines.MedicineCondition;

import java.util.ArrayList;
import java.util.List;

/** An item registered for collection. Household-returned items are never pharmacy stock. */
public class CollectionItem {

    private String medicineId;
    private String medicineName;
    private MedicineCategory category;
    private int quantity;
    private String unit;
    private MedicineCondition condition;
    private boolean eligible;
    private String handling;
    private List<String> reasons = new ArrayList<>();

    public String getMedicineId() {
        return medicineId;
    }

    public void setMedicineId(String medicineId) {
        this.medicineId = medicineId;
    }

    public String getMedicineName() {
        return medicineName;
    }

    public void setMedicineName(String medicineName) {
        this.medicineName = medicineName;
    }

    public MedicineCategory getCategory() {
        return category;
    }

    public void setCategory(MedicineCategory category) {
        this.category = category;
    }

    public int getQuantity() {
        return quantity;
    }

    public void setQuantity(int quantity) {
        this.quantity = quantity;
    }

    public String getUnit() {
        return unit;
    }

    public void setUnit(String unit) {
        this.unit = unit;
    }

    public MedicineCondition getCondition() {
        return condition;
    }

    public void setCondition(MedicineCondition condition) {
        this.condition = condition;
    }

    public boolean isEligible() {
        return eligible;
    }

    public void setEligible(boolean eligible) {
        this.eligible = eligible;
    }

    public String getHandling() {
        return handling;
    }

    public void setHandling(String handling) {
        this.handling = handling;
    }

    public List<String> getReasons() {
        return reasons;
    }

    public void setReasons(List<String> reasons) {
        this.reasons = reasons;
    }
}
