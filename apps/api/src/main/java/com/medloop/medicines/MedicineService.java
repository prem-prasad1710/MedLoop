package com.medloop.medicines;

import com.medloop.common.ApiException;
import com.medloop.common.AppClock;
import com.medloop.common.PageResponse;
import com.medloop.households.Household;
import com.medloop.households.HouseholdMember;
import com.medloop.households.HouseholdMemberRepository;
import com.medloop.households.HouseholdService;
import com.medloop.medicines.MedicineDtos.ExpirySummaryDto;
import com.medloop.medicines.MedicineDtos.MedicineDto;
import com.medloop.medicines.MedicineDtos.MedicineRequest;
import com.medloop.medicines.MedicineDtos.PassportDto;
import com.medloop.medicines.MedicineDtos.PassportEventDto;
import com.medloop.security.SecurityUtils;
import com.medloop.security.UserPrincipal;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

@Service
public class MedicineService {

    private final MedicineRepository medicineRepository;
    private final MedicineEventRepository eventRepository;
    private final HouseholdService householdService;
    private final HouseholdMemberRepository memberRepository;

    public MedicineService(MedicineRepository medicineRepository, MedicineEventRepository eventRepository,
                           HouseholdService householdService, HouseholdMemberRepository memberRepository) {
        this.medicineRepository = medicineRepository;
        this.eventRepository = eventRepository;
        this.householdService = householdService;
        this.memberRepository = memberRepository;
    }

    public PageResponse<MedicineDto> list(String userId, String householdId, String q, ExpiryStatus status,
                                          MedicineCategory category, String assignedMemberId,
                                          int page, int size, String sort) {
        String resolved = householdService.resolveHouseholdId(householdId, userId);
        householdService.requireMembership(resolved, userId);
        LocalDate today = AppClock.today();
        Map<String, String> memberNames = memberNames(resolved);

        String needle = q == null ? null : q.trim().toLowerCase(Locale.ROOT);
        List<Medicine> filtered = medicineRepository
                .findByHouseholdIdAndRecordStatus(resolved, Medicine.RecordStatus.ACTIVE).stream()
                .filter(m -> !m.isHandedOver())
                .filter(m -> needle == null || needle.isEmpty() || matches(m, needle))
                .filter(m -> category == null || m.getCategory() == category)
                .filter(m -> assignedMemberId == null || assignedMemberId.isBlank()
                        || assignedMemberId.equals(m.getAssignedMemberId()))
                .filter(m -> status == null || ExpiryCalculator.status(m.getExpiryDate(), today) == status)
                .sorted(comparator(sort, today))
                .toList();

        int safeSize = Math.min(Math.max(size, 1), 200);
        int safePage = Math.max(page, 0);
        int from = Math.min(safePage * safeSize, filtered.size());
        int to = Math.min(from + safeSize, filtered.size());
        List<MedicineDto> content = filtered.subList(from, to).stream()
                .map(m -> MedicineDto.from(m, today, memberNames.get(m.getAssignedMemberId())))
                .toList();
        return PageResponse.ofList(content, safePage, safeSize, filtered.size());
    }

    public List<MedicineDto> listForHousehold(String householdId, String userId) {
        householdService.requireMembership(householdId, userId);
        LocalDate today = AppClock.today();
        Map<String, String> memberNames = memberNames(householdId);
        return medicineRepository.findByHouseholdIdAndRecordStatus(householdId, Medicine.RecordStatus.ACTIVE).stream()
                .filter(m -> !m.isHandedOver())
                .sorted(Comparator.comparing(Medicine::getExpiryDate, Comparator.nullsLast(Comparator.naturalOrder())))
                .map(m -> MedicineDto.from(m, today, memberNames.get(m.getAssignedMemberId())))
                .toList();
    }

    public MedicineDto get(String id, String userId) {
        Medicine medicine = requireActive(id);
        householdService.requireMembership(medicine.getHouseholdId(), userId);
        return toDto(medicine);
    }

    public MedicineDto create(String userId, MedicineRequest request) {
        String householdId = householdService.resolveHouseholdId(request.householdId(), userId);
        householdService.requireWriteAccess(householdId, userId);
        validateRequest(householdId, request);

        Household household = householdService.requireMembership(householdId, userId);
        Medicine medicine = new Medicine();
        medicine.setHouseholdId(householdId);
        apply(medicine, request);
        medicine.setDetailsConfirmed(request.detailsConfirmed() == null || request.detailsConfirmed());
        medicine.setDemo(household.isDemo());
        medicine.setCreatedBy(userId);
        medicine = medicineRepository.save(medicine);

        String actorRole = primaryRole();
        recordEvent(medicine, MedicineEventType.ADDED, "Added to cabinet",
                "Recorded with quantity " + medicine.getQuantity() + " " + medicine.getUnit(), userId, actorRole);
        if (medicine.isDetailsConfirmed()) {
            recordEvent(medicine, MedicineEventType.DETAILS_CONFIRMED, "Details confirmed",
                    "Details were reviewed by the household member", userId, actorRole);
        }
        return toDto(medicine);
    }

    public MedicineDto update(String id, String userId, MedicineRequest request) {
        Medicine medicine = requireActive(id);
        householdService.requireWriteAccess(medicine.getHouseholdId(), userId);
        validateRequest(medicine.getHouseholdId(), request);
        boolean wasConfirmed = medicine.isDetailsConfirmed();
        apply(medicine, request);
        if (request.detailsConfirmed() != null) {
            medicine.setDetailsConfirmed(request.detailsConfirmed());
        }
        medicine = medicineRepository.save(medicine);
        if (!wasConfirmed && medicine.isDetailsConfirmed()) {
            recordEvent(medicine, MedicineEventType.DETAILS_CONFIRMED, "Details confirmed",
                    "Details were reviewed by the household member", userId, primaryRole());
        }
        return toDto(medicine);
    }

    public void remove(String id, String userId) {
        Medicine medicine = requireActive(id);
        householdService.requireWriteAccess(medicine.getHouseholdId(), userId);
        medicine.setRecordStatus(Medicine.RecordStatus.REMOVED);
        medicine.setRemovedAt(Instant.now());
        medicineRepository.save(medicine);
        recordEvent(medicine, MedicineEventType.REMOVED, "Removed from cabinet",
                "This record was removed from the household cabinet", userId, primaryRole());
    }

    public PassportDto passport(String id, String userId) {
        Medicine medicine = requireActive(id);
        householdService.requireMembership(medicine.getHouseholdId(), userId);
        List<PassportEventDto> events = eventRepository.findByMedicineIdOrderByOccurredAtAsc(id).stream()
                .map(PassportEventDto::from).toList();
        return new PassportDto(medicine.getId(), medicine.getName(), events);
    }

    public ExpirySummaryDto expirySummary(String userId, String householdId) {
        String resolved = householdService.resolveHouseholdId(householdId, userId);
        LocalDate today = AppClock.today();
        List<Medicine> meds = medicineRepository.findByHouseholdIdAndRecordStatus(resolved, Medicine.RecordStatus.ACTIVE)
                .stream().filter(m -> !m.isHandedOver()).toList();
        long expired = meds.stream().filter(m -> ExpiryCalculator.status(m.getExpiryDate(), today) == ExpiryStatus.EXPIRED).count();
        long soon = meds.stream().filter(m -> ExpiryCalculator.status(m.getExpiryDate(), today) == ExpiryStatus.EXPIRING_SOON).count();
        long safe = meds.stream().filter(m -> ExpiryCalculator.status(m.getExpiryDate(), today) == ExpiryStatus.SAFE).count();
        long unknown = meds.stream().filter(m -> ExpiryCalculator.status(m.getExpiryDate(), today) == ExpiryStatus.UNKNOWN).count();
        return new ExpirySummaryDto(expired, soon, safe, unknown, meds.size());
    }

    public Medicine requireActive(String id) {
        Medicine medicine = medicineRepository.findById(id).orElseThrow(() -> ApiException.notFound("Medicine"));
        if (medicine.getRecordStatus() != Medicine.RecordStatus.ACTIVE) {
            throw ApiException.notFound("Medicine");
        }
        return medicine;
    }

    /** Loads a medicine and verifies the user can access its household. */
    public Medicine requireAccessible(String id, String userId) {
        Medicine medicine = requireActive(id);
        householdService.requireMembership(medicine.getHouseholdId(), userId);
        return medicine;
    }

    public MedicineDto toDto(Medicine medicine) {
        String memberName = medicine.getAssignedMemberId() == null ? null
                : memberRepository.findByHouseholdIdAndUserId(medicine.getHouseholdId(), medicine.getAssignedMemberId())
                .map(HouseholdMember::getName).orElse(null);
        return MedicineDto.from(medicine, AppClock.today(), memberName);
    }

    public void recordEvent(Medicine medicine, MedicineEventType type, String label, String detail,
                            String actorId, String actorRole) {
        eventRepository.save(new MedicineEvent(medicine.getId(), medicine.getHouseholdId(), type, label, detail,
                actorId, actorRole));
    }

    private void apply(Medicine medicine, MedicineRequest request) {
        medicine.setName(request.name().trim());
        medicine.setBrand(trimToNull(request.brand()));
        medicine.setManufacturer(trimToNull(request.manufacturer()));
        medicine.setStrength(trimToNull(request.strength()));
        medicine.setDosageForm(trimToNull(request.dosageForm()));
        medicine.setBatchNumber(trimToNull(request.batchNumber()));
        medicine.setManufacturingDate(request.manufacturingDate());
        medicine.setExpiryDate(request.expiryDate());
        medicine.setQuantity(request.quantity());
        medicine.setUnit(request.unit() == null || request.unit().isBlank() ? "units" : request.unit().trim());
        medicine.setCategory(request.category());
        medicine.setPrescriptionRequired(request.prescriptionRequired());
        medicine.setStorageNotes(trimToNull(request.storageNotes()));
        medicine.setNotes(trimToNull(request.notes()));
        medicine.setAssignedMemberId(trimToNull(request.assignedMemberId()));
        medicine.setImageUrl(trimToNull(request.imageUrl()));
    }

    private void validateRequest(String householdId, MedicineRequest request) {
        if (request.manufacturingDate() != null && request.expiryDate() != null
                && request.expiryDate().isBefore(request.manufacturingDate())) {
            throw ApiException.badRequest("INVALID_DATES", "Expiry date cannot be before the manufacturing date");
        }
        if (request.assignedMemberId() != null && !request.assignedMemberId().isBlank()
                && memberRepository.findByHouseholdIdAndUserId(householdId, request.assignedMemberId()).isEmpty()) {
            throw ApiException.badRequest("INVALID_MEMBER", "The selected family member is not part of this household");
        }
    }

    private boolean matches(Medicine m, String needle) {
        return contains(m.getName(), needle) || contains(m.getBrand(), needle)
                || contains(m.getManufacturer(), needle) || contains(m.getStrength(), needle);
    }

    private boolean contains(String value, String needle) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(needle);
    }

    private Comparator<Medicine> comparator(String sort, LocalDate today) {
        String s = sort == null ? "createdAt,desc" : sort;
        String[] parts = s.split(",");
        String field = parts[0].trim();
        boolean asc = parts.length < 2 || parts[1].trim().equalsIgnoreCase("asc");
        Comparator<Medicine> comparator = switch (field) {
            case "name" -> Comparator.comparing(Medicine::getName, Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER));
            case "expiryDate" -> Comparator.comparing(Medicine::getExpiryDate, Comparator.nullsLast(Comparator.naturalOrder()));
            case "quantity" -> Comparator.comparingInt(Medicine::getQuantity);
            case "createdAt" -> Comparator.comparing(Medicine::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder()));
            default -> Comparator.comparing((Medicine m) -> ExpiryCalculator.status(m.getExpiryDate(), today).ordinal())
                    .thenComparing(Medicine::getExpiryDate, Comparator.nullsLast(Comparator.naturalOrder()));
        };
        return asc ? comparator : comparator.reversed();
    }

    private Map<String, String> memberNames(String householdId) {
        Map<String, String> map = new HashMap<>();
        for (HouseholdMember m : memberRepository.findByHouseholdId(householdId)) {
            map.put(m.getUserId() != null ? m.getUserId() : m.getId(), m.getName());
        }
        return map;
    }

    private String primaryRole() {
        UserPrincipal principal = SecurityUtils.currentUser();
        return principal.roles().stream().map(Enum::name).sorted().findFirst().orElse("CONSUMER");
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
