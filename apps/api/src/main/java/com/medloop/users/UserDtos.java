package com.medloop.users;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.Set;

public final class UserDtos {

    private UserDtos() {
    }

    public record UserDto(
            String id,
            String fullName,
            String email,
            String phone,
            Set<Role> roles,
            boolean enabled,
            boolean phoneVerified,
            NotificationPreferences notificationPreferences,
            boolean demo,
            Instant createdAt
    ) {
        public static UserDto from(User user) {
            return new UserDto(user.getId(), user.getFullName(), user.getEmail(), user.getPhone(),
                    Set.copyOf(user.getRoles()), user.isEnabled(), user.isPhoneVerified(),
                    user.getNotificationPreferences(), user.isDemo(), user.getCreatedAt());
        }
    }

    public record NotificationPrefsInput(Boolean expiryReminders, Boolean collectionUpdates,
                                         Boolean orderUpdates, Boolean rewardUpdates) {
    }

    public record UpdateProfileRequest(
            @Size(min = 2, max = 80, message = "Name must be between 2 and 80 characters") String fullName,
            @Pattern(regexp = "^[6-9]\\d{9}$", message = "Enter a valid 10-digit Indian mobile number") String phone,
            NotificationPrefsInput notificationPreferences
    ) {
    }
}
