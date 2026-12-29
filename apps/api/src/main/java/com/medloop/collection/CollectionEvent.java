package com.medloop.collection;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/** Append-only timeline for a collection request. Idempotent events carry a unique dedupe key. */
@Document("collectionEvents")
public class CollectionEvent {

    @Id
    private String id;

    @Indexed
    private String collectionId;

    private CollectionEventType type;
    private String label;
    private String detail;
    private String actorRole;

    @Indexed(unique = true, sparse = true)
    private String dedupeKey;

    private Instant createdAt = Instant.now();

    public CollectionEvent() {
    }

    public CollectionEvent(String collectionId, CollectionEventType type, String label, String detail,
                           String actorRole, String dedupeKey) {
        this.collectionId = collectionId;
        this.type = type;
        this.label = label;
        this.detail = detail;
        this.actorRole = actorRole;
        this.dedupeKey = dedupeKey;
    }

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

    public CollectionEventType getType() {
        return type;
    }

    public void setType(CollectionEventType type) {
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

    public String getActorRole() {
        return actorRole;
    }

    public void setActorRole(String actorRole) {
        this.actorRole = actorRole;
    }

    public String getDedupeKey() {
        return dedupeKey;
    }

    public void setDedupeKey(String dedupeKey) {
        this.dedupeKey = dedupeKey;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
