package com.medloop.orders;

import java.time.Instant;

public class OrderTimelineEntry {

    private String status;
    private String label;
    private String note;
    private Instant at;

    public OrderTimelineEntry() {
    }

    public OrderTimelineEntry(String status, String label, String note, Instant at) {
        this.status = status;
        this.label = label;
        this.note = note;
        this.at = at;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getLabel() {
        return label;
    }

    public void setLabel(String label) {
        this.label = label;
    }

    public String getNote() {
        return note;
    }

    public void setNote(String note) {
        this.note = note;
    }

    public Instant getAt() {
        return at;
    }

    public void setAt(Instant at) {
        this.at = at;
    }
}
