package com.medloop.security;

import com.medloop.users.Role;
import com.medloop.users.User;

import java.util.Set;

public record UserPrincipal(String id, String email, String fullName, Set<Role> roles) {

    public static UserPrincipal from(User user) {
        return new UserPrincipal(user.getId(), user.getEmail(), user.getFullName(), Set.copyOf(user.getRoles()));
    }

    public boolean hasRole(Role role) {
        return roles.contains(role);
    }

    public boolean isAdmin() {
        return hasRole(Role.OPERATIONS_ADMIN) || hasRole(Role.SUPER_ADMIN);
    }
}
