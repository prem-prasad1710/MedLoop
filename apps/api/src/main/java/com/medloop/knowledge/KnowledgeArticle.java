package com.medloop.knowledge;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.ArrayList;
import java.util.List;

/**
 * Medicine Safety Knowledge Centre article. Seeded editorial drafts are labelled demo/unreviewed
 * until a registered pharmacist signs off (expertReviewed = true). AI never invents medical guidance here.
 */
@Document("knowledgeArticles")
public class KnowledgeArticle {

    @Id
    private String id;

    @Indexed(unique = true)
    private String slug;

    private String title;
    private String summary;
    private String category;
    private int readMinutes;
    private String body;
    private List<String> sources = new ArrayList<>();
    private String reviewedBy;
    private boolean expertReviewed = false;
    private boolean demo = true;
    private int displayOrder = 0;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getSlug() {
        return slug;
    }

    public void setSlug(String slug) {
        this.slug = slug;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getSummary() {
        return summary;
    }

    public void setSummary(String summary) {
        this.summary = summary;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public int getReadMinutes() {
        return readMinutes;
    }

    public void setReadMinutes(int readMinutes) {
        this.readMinutes = readMinutes;
    }

    public String getBody() {
        return body;
    }

    public void setBody(String body) {
        this.body = body;
    }

    public List<String> getSources() {
        return sources;
    }

    public void setSources(List<String> sources) {
        this.sources = sources;
    }

    public String getReviewedBy() {
        return reviewedBy;
    }

    public void setReviewedBy(String reviewedBy) {
        this.reviewedBy = reviewedBy;
    }

    public boolean isExpertReviewed() {
        return expertReviewed;
    }

    public void setExpertReviewed(boolean expertReviewed) {
        this.expertReviewed = expertReviewed;
    }

    public boolean isDemo() {
        return demo;
    }

    public void setDemo(boolean demo) {
        this.demo = demo;
    }

    public int getDisplayOrder() {
        return displayOrder;
    }

    public void setDisplayOrder(int displayOrder) {
        this.displayOrder = displayOrder;
    }
}
