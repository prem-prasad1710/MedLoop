package com.medloop.users;

import com.medloop.common.ApiException;
import com.medloop.security.SecurityUtils;
import com.medloop.users.UserDtos.NotificationPrefsInput;
import com.medloop.users.UserDtos.UpdateProfileRequest;
import com.medloop.users.UserDtos.UserDto;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
public class UserService {

    private final UserRepository repository;

    public UserService(UserRepository repository) {
        this.repository = repository;
    }

    public User require(String id) {
        return repository.findById(id).orElseThrow(() -> ApiException.notFound("User"));
    }

    public User currentUser() {
        return require(SecurityUtils.currentUserId());
    }

    public Optional<User> findByEmail(String email) {
        return email == null ? Optional.empty() : repository.findByEmailIgnoreCase(email.trim());
    }

    public UserDto me() {
        return UserDto.from(currentUser());
    }

    public UserDto updateProfile(UpdateProfileRequest request) {
        User user = currentUser();
        if (request.fullName() != null && !request.fullName().isBlank()) {
            user.setFullName(request.fullName().trim());
        }
        if (request.phone() != null && !request.phone().equals(user.getPhone())) {
            if (repository.existsByPhone(request.phone())) {
                throw ApiException.conflict("PHONE_IN_USE", "That mobile number is already registered");
            }
            user.setPhone(request.phone());
            user.setPhoneVerified(false);
        }
        if (request.notificationPreferences() != null) {
            NotificationPrefsInput in = request.notificationPreferences();
            NotificationPreferences prefs = user.getNotificationPreferences() == null
                    ? NotificationPreferences.defaults() : user.getNotificationPreferences();
            if (in.expiryReminders() != null) prefs.setExpiryReminders(in.expiryReminders());
            if (in.collectionUpdates() != null) prefs.setCollectionUpdates(in.collectionUpdates());
            if (in.orderUpdates() != null) prefs.setOrderUpdates(in.orderUpdates());
            if (in.rewardUpdates() != null) prefs.setRewardUpdates(in.rewardUpdates());
            user.setNotificationPreferences(prefs);
        }
        return UserDto.from(repository.save(user));
    }
}
