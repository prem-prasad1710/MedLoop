package com.medloop.users;

public class NotificationPreferences {

    private boolean expiryReminders = true;
    private boolean collectionUpdates = true;
    private boolean orderUpdates = true;
    private boolean rewardUpdates = true;

    public static NotificationPreferences defaults() {
        return new NotificationPreferences();
    }

    public boolean isExpiryReminders() {
        return expiryReminders;
    }

    public void setExpiryReminders(boolean expiryReminders) {
        this.expiryReminders = expiryReminders;
    }

    public boolean isCollectionUpdates() {
        return collectionUpdates;
    }

    public void setCollectionUpdates(boolean collectionUpdates) {
        this.collectionUpdates = collectionUpdates;
    }

    public boolean isOrderUpdates() {
        return orderUpdates;
    }

    public void setOrderUpdates(boolean orderUpdates) {
        this.orderUpdates = orderUpdates;
    }

    public boolean isRewardUpdates() {
        return rewardUpdates;
    }

    public void setRewardUpdates(boolean rewardUpdates) {
        this.rewardUpdates = rewardUpdates;
    }
}
