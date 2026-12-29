package com.medloop.expiry;

import com.medloop.common.AppClock;
import com.medloop.households.HouseholdMember;
import com.medloop.households.HouseholdMemberRepository;
import com.medloop.medicines.ExpiryCalculator;
import com.medloop.medicines.ExpiryStatus;
import com.medloop.medicines.Medicine;
import com.medloop.medicines.MedicineEvent;
import com.medloop.medicines.MedicineEventRepository;
import com.medloop.medicines.MedicineEventType;
import com.medloop.medicines.MedicineRepository;
import com.medloop.notifications.NotificationService;
import com.medloop.notifications.NotificationType;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Objects;

@Service
public class ReminderService {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("d MMM yyyy");

    private final MedicineRepository medicineRepository;
    private final HouseholdMemberRepository memberRepository;
    private final NotificationService notificationService;
    private final MedicineEventRepository eventRepository;

    public ReminderService(MedicineRepository medicineRepository, HouseholdMemberRepository memberRepository,
                           NotificationService notificationService, MedicineEventRepository eventRepository) {
        this.medicineRepository = medicineRepository;
        this.memberRepository = memberRepository;
        this.notificationService = notificationService;
        this.eventRepository = eventRepository;
    }

    public record ReminderRun(int evaluated, int created) {
    }

    /**
     * Evaluates every active household medicine and creates expiry reminders where the user has not been
     * notified for the same window. Idempotent: re-running the job never duplicates notifications or passport events.
     */
    public ReminderRun runReminders() {
        LocalDate today = AppClock.today();
        List<Medicine> medicines = medicineRepository.findByRecordStatus(Medicine.RecordStatus.ACTIVE);
        int evaluated = 0;
        int created = 0;
        for (Medicine medicine : medicines) {
            if (medicine.getRecordStatus() != Medicine.RecordStatus.ACTIVE || medicine.isHandedOver()) {
                continue;
            }
            evaluated++;
            ExpiryStatus status = ExpiryCalculator.status(medicine.getExpiryDate(), today);
            String baseKey;
            NotificationType type;
            String title;
            String message;
            switch (status) {
                case EXPIRED -> {
                    baseKey = "expiry:" + medicine.getId() + ":EXPIRED:" + medicine.getExpiryDate();
                    type = NotificationType.EXPIRED;
                    title = "This medicine has passed its recorded expiry date";
                    message = medicine.getName() + " passed its recorded expiry date on "
                            + medicine.getExpiryDate().format(DATE_FMT)
                            + ". Store it out of reach of children and register it for safe collection.";
                }
                case EXPIRING_SOON -> {
                    long days = ExpiryCalculator.daysToExpiry(medicine.getExpiryDate(), today);
                    baseKey = "expiry:" + medicine.getId() + ":EXPIRING_SOON:" + medicine.getExpiryDate();
                    type = NotificationType.EXPIRING_SOON;
                    title = "Your medicine expires soon";
                    message = medicine.getName() + " expires on " + medicine.getExpiryDate().format(DATE_FMT)
                            + (days == 0 ? " (today)" : " (in " + days + (days == 1 ? " day" : " days") + ")")
                            + ". Review your household medicine cabinet.";
                }
                case UNKNOWN -> {
                    baseKey = "expiry:" + medicine.getId() + ":UNKNOWN";
                    type = NotificationType.EXPIRY_UNKNOWN;
                    title = "Expiry date missing from your cabinet record";
                    message = medicine.getName() + " has no recorded expiry date. Check the storage instructions "
                            + "on the original packaging and update the record. Contact a pharmacist if you have questions.";
                }
                default -> {
                    continue;
                }
            }

            List<String> memberUserIds = memberRepository.findByHouseholdId(medicine.getHouseholdId()).stream()
                    .filter(m -> m.getStatus() == HouseholdMember.Status.ACTIVE)
                    .map(HouseholdMember::getUserId).filter(Objects::nonNull).toList();
            if (memberUserIds.isEmpty()) {
                continue;
            }
            // Only write the passport event when at least one member actually receives the reminder.
            boolean alreadyRecorded = eventRepository.existsByMedicineIdAndTypeAndDetailContaining(
                    medicine.getId(), MedicineEventType.EXPIRY_REMINDER_SENT, baseKey);
            if (alreadyRecorded) {
                continue;
            }
            int thisCount = notificationService.notifyUsers(memberUserIds, type, title, message,
                    medicine.getHouseholdId(), medicine.getId(), null, null, baseKey);
            if (thisCount > 0) {
                created += thisCount;
                eventRepository.save(new MedicineEvent(medicine.getId(), medicine.getHouseholdId(),
                        MedicineEventType.EXPIRY_REMINDER_SENT, "Expiry reminder sent", baseKey, "system", "SYSTEM"));
            }
        }
        return new ReminderRun(evaluated, created);
    }
}
