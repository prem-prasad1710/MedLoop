package com.medloop.security;

import com.medloop.common.ApiException;
import com.medloop.users.Role;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class SecurityUtils {

    private SecurityUtils() {
    }

    public static UserPrincipal currentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
            throw ApiException.unauthorized("Authentication is required");
        }
        return principal;
    }

    public static String currentUserId() {
        return currentUser().id();
    }

    public static boolean hasRole(Role role) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.getPrincipal() instanceof UserPrincipal principal
                && principal.hasRole(role);
    }

    public static boolean isAdmin() {
        return hasRole(Role.OPERATIONS_ADMIN) || hasRole(Role.SUPER_ADMIN);
    }
}
