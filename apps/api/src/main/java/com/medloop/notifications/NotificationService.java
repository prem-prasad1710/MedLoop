package com.medloop.notifications;

import com.medloop.common.ApiException;
import com.medloop.notifications.NotificationDtos.NotificationDto;
import com.medloop.users.NotificationPreferences;
import com.medloop.users.User;
import com.medloop.users.UserRepository;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

@Service
public class NotificationService {

    private final NotificationRepository repository;
    private final UserRepository userRepository;

    public NotificationService(NotificationRepository repository, UserRepository userRepository) {
        this.repository = repository;
        this.userRepository = userRepository;
    }

    public List<NotificationDto> list(String userId, boolean unreadOnly) {
        List<Notification> items = unreadOnly
                ? repository.findByUserIdAndReadFalseOrderByCreatedAtDesc(userId)
                : repository.findByUserIdOrderByCreatedAtDesc(userId);
        return items.stream().limit(100).map(NotificationDto::from).toList();
    }

    public long unreadCount(String userId) {
        return repository.countByUserIdAndReadFalse(userId);
    }

    public NotificationDto markRead(String id, String userId) {
        Notification notification = repository.findById(id).orElseThrow(() -> ApiException.notFound("Notification"));
        if (!notification.getUserId().equals(userId)) {
            throw ApiException.forbidden("You do not have access to this notification");
        }
        notification.setRead(true);
        return NotificationDto.from(repository.save(notification));
    }

    public int markAllRead(String userId) {
        List<Notification> unread = repository.findByUserIdAndReadFalseOrderByCreatedAtDesc(userId);
        unread.forEach(n -> n.setRead(true));
        repository.saveAll(unread);
        return unread.size();
    }

    /**
     * Creates a notification for a single user if their preferences allow the type and the dedupe key is new.
     * Returns true when a notification was created.
     */
    public boolean notifyUser(String userId, NotificationType type, String title, String message,
                              String householdId, String medicineId, String collectionId, String orderId,
                              String dedupeKey) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null || !wantsNotification(user, type)) {
            return false;
        }
        if (dedupeKey != null && repository.existsByDedupeKey(dedupeKey)) {
            return false;
        }
        Notification n = new Notification();
        n.setUserId(userId);
        n.setHouseholdId(householdId);
        n.setType(type);
        n.setTitle(title);
        n.setMessage(message);
        n.setMedicineId(medicineId);
        n.setCollectionId(collectionId);
        n.setOrderId(orderId);
        n.setDedupeKey(dedupeKey);
        n.setCreatedAt(Instant.now());
        try {
            repository.save(n);
            return true;
        } catch (DuplicateKeyException ex) {
            // Another request created the same notification concurrently — fine, it is idempotent.
            return false;
        }
    }

    /** Creates notifications for several users; dedupe keys are suffixed with the user id. */
    public int notifyUsers(Collection<String> userIds, NotificationType type, String title, String message,
                           String householdId, String medicineId, String collectionId, String orderId,
                           String dedupeBase) {
        int created = 0;
        for (String userId : userIds) {
            String key = dedupeBase == null ? null : dedupeBase + ":" + userId;
            if (notifyUser(userId, type, title, message, householdId, medicineId, collectionId, orderId, key)) {
                created++;
            }
        }
        return created;
    }

    private boolean wantsNotification(User user, NotificationType type) {
        NotificationPreferences prefs = user.getNotificationPreferences() == null
                ? NotificationPreferences.defaults() : user.getNotificationPreferences();
        return switch (type) {
            case EXPIRING_SOON, EXPIRED, EXPIRY_UNKNOWN -> prefs.isExpiryReminders();
            case COLLECTION_UPDATE -> prefs.isCollectionUpdates();
            case ORDER_UPDATE, PRESCRIPTION_UPDATE -> prefs.isOrderUpdates();
            case REWARD -> prefs.isRewardUpdates();
            case SYSTEM -> true;
        };
    }
}
