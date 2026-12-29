package com.medloop.expiry;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class ReminderScheduler {

    private static final Logger log = LoggerFactory.getLogger(ReminderScheduler.class);

    private final ReminderService reminderService;

    public ReminderScheduler(ReminderService reminderService) {
        this.reminderService = reminderService;
    }

    /** Runs every day at 08:00 IST. Also triggerable by an admin via POST /api/v1/expiry/run-reminders. */
    @Scheduled(cron = "0 0 8 * * *", zone = "Asia/Kolkata")
    public void dailyExpiryReminders() {
        try {
            ReminderService.ReminderRun run = reminderService.runReminders();
            log.info("Expiry reminder job finished: evaluated={} created={}", run.evaluated(), run.created());
        } catch (Exception ex) {
            log.error("Expiry reminder job failed", ex);
        }
    }
}
