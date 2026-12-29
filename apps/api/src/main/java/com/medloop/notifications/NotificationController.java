package com.medloop.notifications;

import com.medloop.notifications.NotificationDtos.NotificationDto;
import com.medloop.security.SecurityUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public List<NotificationDto> list(@RequestParam(defaultValue = "false") boolean unreadOnly) {
        return notificationService.list(SecurityUtils.currentUserId(), unreadOnly);
    }

    @PostMapping("/{id}/read")
    public NotificationDto markRead(@PathVariable String id) {
        return notificationService.markRead(id, SecurityUtils.currentUserId());
    }

    @PostMapping("/read-all")
    public Map<String, Integer> markAllRead() {
        return Map.of("updated", notificationService.markAllRead(SecurityUtils.currentUserId()));
    }
}
