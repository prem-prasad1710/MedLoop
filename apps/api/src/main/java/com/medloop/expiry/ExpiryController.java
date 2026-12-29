package com.medloop.expiry;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/expiry")
public class ExpiryController {

    private final ReminderService reminderService;

    public ExpiryController(ReminderService reminderService) {
        this.reminderService = reminderService;
    }

    @PostMapping("/run-reminders")
    @PreAuthorize("hasAnyRole('OPERATIONS_ADMIN','SUPER_ADMIN')")
    public ReminderService.ReminderRun runReminders() {
        return reminderService.runReminders();
    }
}
