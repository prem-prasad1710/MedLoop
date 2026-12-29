package com.medloop.orders;

import java.time.Instant;

public final class OrderTimeline {

    private OrderTimeline() {
    }

    public static void add(Order order, OrderStatus status, String label, String note) {
        order.getTimeline().add(new OrderTimelineEntry(status.name(), label, note, Instant.now()));
    }
}
