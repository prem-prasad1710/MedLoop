package com.medloop.notifications;

import java.time.Instant;

public final class NotificationDtos {

    private NotificationDtos() {
    }

    public record NotificationDto(String id, NotificationType type, String title, String message, String medicineId,
                                  String collectionId, String orderId, boolean read, Instant createdAt) {
        public static NotificationDto from(Notification n) {
            return new NotificationDto(n.getId(), n.getType(), n.getTitle(), n.getMessage(), n.getMedicineId(),
                    n.getCollectionId(), n.getOrderId(), n.isRead(), n.getCreatedAt());
        }
    }
}
