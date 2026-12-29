package com.medloop.disposal;

import com.medloop.medicines.MedicineCategory;
import com.medloop.medicines.MedicineCondition;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.ArrayList;
import java.util.List;

/**
 * Configurable collection eligibility rule by state and medicine category.
 * Rules are seeded (see DemoDataSeeder) and can be refined as local rules change.
 */
@Document("disposalRules")
public class DisposalRule {

    public static final String DEFAULT_STATE = "DEFAULT";

    @Id
    private String id;

    /** State name (upper case) or "DEFAULT" to apply everywhere an enabled state has no specific rule. */
    private String state = DEFAULT_STATE;

    /** null = applies to all categories. */
    private MedicineCategory category;

    private boolean eligible = true;

    /** STANDARD, SPECIAL_HANDLING or NOT_ACCEPTED. */
    private String handling = "STANDARD";

    private List<MedicineCondition> excludedConditions = new ArrayList<>();

    private String notes;

    /** Reference to the rule source document (kept for auditability when rules change). */
    private String sourceNote;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getState() {
        return state;
    }

    public void setState(String state) {
        this.state = state;
    }

    public MedicineCategory getCategory() {
        return category;
    }

    public void setCategory(MedicineCategory category) {
        this.category = category;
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

    public List<MedicineCondition> getExcludedConditions() {
        return excludedConditions;
    }

    public void setExcludedConditions(List<MedicineCondition> excludedConditions) {
        this.excludedConditions = excludedConditions;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public String getSourceNote() {
        return sourceNote;
    }

    public void setSourceNote(String sourceNote) {
        this.sourceNote = sourceNote;
    }
}
