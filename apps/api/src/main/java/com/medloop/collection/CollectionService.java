package com.medloop.collection;

import com.medloop.audit.AuditService;
import com.medloop.common.ApiException;
import com.medloop.common.AppClock;
import com.medloop.common.PageResponse;
import com.medloop.config.ComplianceConfig;
import com.medloop.config.ComplianceService;
import com.medloop.collection.CollectionDtos.CollectionRequestDto;
import com.medloop.collection.CollectionDtos.CreateCollectionRequest;
import com.medloop.collection.CollectionDtos.EligibilityResponse;
import com.medloop.collection.CollectionDtos.EventDto;
import com.medloop.collection.CollectionDtos.HandoverRequest;
import com.medloop.collection.CollectionDtos.ItemEligibility;
import com.medloop.collection.CollectionDtos.ItemInput;
import com.medloop.collection.CollectionDtos.PartnerDto;
import com.medloop.collection.CollectionDtos.ReceiveRequest;
import com.medloop.collection.CollectionDtos.ScheduleRequest;
import com.medloop.collection.CollectionDtos.VerifyOutcomeRequest;
import com.medloop.disposal.DisposalOutcome;
import com.medloop.disposal.DisposalRecord;
import com.medloop.disposal.DisposalRecordRepository;
import com.medloop.disposal.DisposalRule;
import com.medloop.disposal.DisposalRuleRepository;
import com.medloop.households.HouseholdMember;
import com.medloop.households.HouseholdMemberRepository;
import com.medloop.households.HouseholdRole;
import com.medloop.households.HouseholdService;
import com.medloop.medicines.Medicine;
import com.medloop.medicines.MedicineCategory;
import com.medloop.medicines.MedicineCondition;
import com.medloop.medicines.MedicineEventType;
import com.medloop.medicines.MedicineRepository;
import com.medloop.medicines.MedicineService;
import com.medloop.notifications.NotificationService;
import com.medloop.notifications.NotificationType;
import com.medloop.pharmacies.PartnerVerificationStatus;
import com.medloop.rewards.RewardEnums;
import com.medloop.rewards.RewardsService;
import com.medloop.security.SecurityUtils;
import com.medloop.security.UserPrincipal;
import com.medloop.users.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class CollectionService {

    private static final String RULES_NOTE = "Collection eligibility depends on your location and the medicine category. "
            + "Some categories are excluded or need special handling, and collection is only offered where an authorised partner is available.";

    private final CollectionRequestRepository requestRepository;
    private final CollectionEventRepository eventRepository;
    private final CollectionPartnerRepository partnerRepository;
    private final DisposalRuleRepository ruleRepository;
    private final DisposalRecordRepository disposalRecordRepository;
    private final HouseholdService householdService;
    private final HouseholdMemberRepository memberRepository;
    private final MedicineService medicineService;
    private final MedicineRepository medicineRepository;
    private final ComplianceService complianceService;
    private final NotificationService notificationService;
    private final RewardsService rewardsService;
    private final AuditService auditService;
    private final UserRepository userRepository;

    public CollectionService(CollectionRequestRepository requestRepository, CollectionEventRepository eventRepository,
                             CollectionPartnerRepository partnerRepository, DisposalRuleRepository ruleRepository,
                             DisposalRecordRepository disposalRecordRepository, HouseholdService householdService,
                             HouseholdMemberRepository memberRepository, MedicineService medicineService,
                             MedicineRepository medicineRepository, ComplianceService complianceService,
                             NotificationService notificationService, RewardsService rewardsService,
                             AuditService auditService, UserRepository userRepository) {
        this.requestRepository = requestRepository;
        this.eventRepository = eventRepository;
        this.partnerRepository = partnerRepository;
        this.ruleRepository = ruleRepository;
        this.disposalRecordRepository = disposalRecordRepository;
        this.householdService = householdService;
        this.memberRepository = memberRepository;
        this.medicineService = medicineService;
        this.medicineRepository = medicineRepository;
        this.complianceService = complianceService;
        this.notificationService = notificationService;
        this.rewardsService = rewardsService;
        this.auditService = auditService;
        this.userRepository = userRepository;
    }

    // ---------------------------------------------------------------- eligibility

    public EligibilityResponse checkEligibility(String userId, String householdId, List<String> medicineIds, String state) {
        String resolved = householdService.resolveHouseholdId(householdId, userId);
        householdService.requireMembership(resolved, userId);
        ComplianceConfig config = complianceService.get();
        String effectiveState = normalizeState(state, config);
        boolean regionSupported = complianceService.isStateSupportedForCollection(effectiveState);
        String regionNote = regionNote(config, effectiveState, regionSupported);

        List<ItemEligibility> items = new ArrayList<>();
        if (medicineIds != null) {
            for (String medicineId : medicineIds) {
                if (medicineId == null || medicineId.isBlank()) continue;
                Medicine medicine = medicineService.requireAccessible(medicineId.trim(), userId);
                if (!medicine.getHouseholdId().equals(resolved)) {
                    throw ApiException.badRequest("INVALID_MEDICINE", "A selected medicine is not in this household");
                }
                Evaluation evaluation = evaluate(effectiveState, medicine.getCategory(), null);
                List<String> reasons = new ArrayList<>(evaluation.reasons());
                if (medicine.isHandedOver()) {
                    reasons.add("This medicine has already been handed over for collection.");
                    evaluation = new Evaluation(false, reasons, evaluation.handling());
                }
                items.add(new ItemEligibility(medicine.getId(), evaluation.eligible(), evaluation.reasons(), evaluation.handling()));
            }
        }
        return new EligibilityResponse(config.isCollectionEnabled(), regionSupported, effectiveState, regionNote,
                RULES_NOTE, items);
    }

    private record Evaluation(boolean eligible, List<String> reasons, String handling) {
    }

    /** Category-level eligibility for the first enabled state (used by audit analytics). */
    public boolean isEligibleForStandardCollection(MedicineCategory category) {
        ComplianceConfig config = complianceService.get();
        if (!config.isCollectionEnabled() || config.getCollectionEnabledStates() == null
                || config.getCollectionEnabledStates().isEmpty()) {
            return false;
        }
        String state = config.getCollectionEnabledStates().get(0).trim().toUpperCase(Locale.ROOT);
        return evaluate(state, category, null).eligible();
    }

    private Evaluation evaluate(String state, MedicineCategory category, MedicineCondition condition) {
        ComplianceConfig config = complianceService.get();
        if (!config.isCollectionEnabled()) {
            return new Evaluation(false, List.of("Safe collection is not currently enabled on MedLoop."), "NOT_AVAILABLE");
        }
        if (!complianceService.isStateSupportedForCollection(state)) {
            return new Evaluation(false, List.of("Safe collection is not yet available in " + titleCase(state) + "."), "REGION_NOT_SUPPORTED");
        }
        DisposalRule rule = findRule(state, category);
        if (rule == null) {
            return new Evaluation(true, List.of(), "STANDARD");
        }
        if (!rule.isEligible()) {
            String note = rule.getNotes() != null ? rule.getNotes() : "This category is not accepted for household collection.";
            return new Evaluation(false, List.of(note), rule.getHandling());
        }
        List<String> reasons = new ArrayList<>();
        if (condition != null && rule.getExcludedConditions() != null && rule.getExcludedConditions().contains(condition)) {
            reasons.add("Items in this condition are not accepted for collection.");
            return new Evaluation(false, reasons, rule.getHandling());
        }
        if ("SPECIAL_HANDLING".equals(rule.getHandling())) {
            if (rule.getNotes() != null && !rule.getNotes().isBlank()) {
                reasons.add(rule.getNotes());
            }
            reasons.add("Requires special handling at handover.");
        }
        return new Evaluation(true, reasons, rule.getHandling());
    }

    private DisposalRule findRule(String state, MedicineCategory category) {
        List<DisposalRule> stateRules = ruleRepository.findByState(state);
        List<DisposalRule> defaults = ruleRepository.findByState(DisposalRule.DEFAULT_STATE);
        for (List<DisposalRule> source : List.of(stateRules, defaults)) {
            for (DisposalRule r : source) {
                if (r.getCategory() == category) return r;
            }
            for (DisposalRule r : source) {
                if (r.getCategory() == null) return r;
            }
        }
        return null;
    }

    // ---------------------------------------------------------------- create

    public CollectionRequestDto create(String userId, CreateCollectionRequest request) {
        String householdId = householdService.resolveHouseholdId(request.householdId(), userId);
        householdService.requireWriteAccess(householdId, userId);
        ComplianceConfig config = complianceService.get();
        if (!config.isCollectionEnabled()) {
            throw ApiException.unprocessable("COLLECTION_UNAVAILABLE", "Safe collection is not currently enabled on MedLoop.");
        }
        String state = request.pickupAddress().state().trim().toUpperCase(Locale.ROOT);
        if (!complianceService.isStateSupportedForCollection(state)) {
            throw ApiException.unprocessable("REGION_NOT_SUPPORTED",
                    "Safe collection is not yet available in " + titleCase(state) + ". Enabled regions: "
                            + config.getCollectionEnabledStates().stream().map(this::titleCase).collect(Collectors.joining(", ")) + ".");
        }

        Set<String> seen = new HashSet<>();
        List<CollectionItem> items = new ArrayList<>();
        List<String> ineligible = new ArrayList<>();
        for (ItemInput input : request.items()) {
            if (!seen.add(input.medicineId())) {
                throw ApiException.badRequest("DUPLICATE_ITEM", "Each medicine can only be listed once per request");
            }
            Medicine medicine = medicineService.requireAccessible(input.medicineId(), userId);
            if (!medicine.getHouseholdId().equals(householdId)) {
                throw ApiException.badRequest("INVALID_MEDICINE", "A selected medicine is not in this household");
            }
            if (medicine.isHandedOver()) {
                throw ApiException.unprocessable("ALREADY_HANDED_OVER", medicine.getName() + " has already been handed over for collection");
            }
            if (input.quantity() > medicine.getQuantity()) {
                throw ApiException.unprocessable("INVALID_QUANTITY", "You can hand over at most "
                        + medicine.getQuantity() + " " + medicine.getUnit() + " of " + medicine.getName());
            }
            Evaluation evaluation = evaluate(state, medicine.getCategory(), input.condition());
            if (!evaluation.eligible()) {
                ineligible.add(medicine.getName() + ": " + String.join(" ", evaluation.reasons()));
            }
            CollectionItem item = new CollectionItem();
            item.setMedicineId(medicine.getId());
            item.setMedicineName(medicine.getName());
            item.setCategory(medicine.getCategory());
            item.setQuantity(input.quantity());
            item.setUnit(medicine.getUnit());
            item.setCondition(input.condition());
            item.setEligible(evaluation.eligible());
            item.setHandling(evaluation.handling());
            item.setReasons(new ArrayList<>(evaluation.reasons()));
            items.add(item);
        }
        if (!ineligible.isEmpty()) {
            throw ApiException.unprocessable("ITEMS_NOT_ELIGIBLE",
                    "Some items cannot be collected right now. " + String.join(" | ", ineligible));
        }

        CollectionRequest entity = new CollectionRequest();
        entity.setHouseholdId(householdId);
        entity.setRequestedBy(userId);
        entity.setItems(items);
        entity.setPickupAddress(request.pickupAddress());
        entity.setState(state);
        entity.setNotes(request.notes() == null || request.notes().isBlank() ? null : request.notes().trim());
        entity.setStatus(CollectionStatus.SUBMITTED);
        entity.setCreatedAt(Instant.now());
        entity.setUpdatedAt(Instant.now());
        entity = requestRepository.save(entity);

        event(entity, CollectionEventType.REQUEST_SUBMITTED, "Request submitted",
                "Your collection request has been recorded. This is not yet a confirmed handover.", null);
        event(entity, CollectionEventType.ELIGIBILITY_REVIEWED, "Eligibility review passed",
                "All items meet the collection rules for " + titleCase(state) + ".", null);

        CollectionPartner partner = findAvailablePartner(state);
        if (partner != null) {
            assignPartner(entity, partner);
            notificationService.notifyUsers(memberUserIds(householdId), NotificationType.COLLECTION_UPDATE,
                    "Authorised collection partner assigned",
                    partner.getName() + " will contact you to schedule the handover.",
                    householdId, null, entity.getId(), null, "collection:" + entity.getId() + ":assigned");
        } else {
            entity.setStatus(CollectionStatus.PENDING_PARTNER);
            entity.setUpdatedAt(Instant.now());
            entity = requestRepository.save(entity);
            notificationService.notifyUsers(memberUserIds(householdId), NotificationType.COLLECTION_UPDATE,
                    "Collection request submitted",
                    "Your request is waiting for an authorised collection partner in " + titleCase(state) + ".",
                    householdId, null, entity.getId(), null, "collection:" + entity.getId() + ":submitted");
        }

        for (CollectionItem item : items) {
            medicineService.requireActive(item.getMedicineId());
            Medicine medicine = medicineRepository.findById(item.getMedicineId()).orElseThrow();
            medicineService.recordEvent(medicine, MedicineEventType.COLLECTION_REQUESTED, "Collection requested",
                    "Included in collection request " + entity.getId() + " (" + item.getQuantity() + " " + item.getUnit() + ")", userId, "CONSUMER");
        }
        return CollectionRequestDto.from(entity);
    }

    private CollectionPartner findAvailablePartner(String state) {
        LocalDate today = AppClock.today();
        return partnerRepository.findByVerificationStatusOrderByNameAsc(PartnerVerificationStatus.VERIFIED).stream()
                .filter(p -> p.getStates() != null && p.getStates().stream().anyMatch(s -> s.equalsIgnoreCase(state)))
                .filter(p -> p.getAuthorisedUntil() == null || !p.getAuthorisedUntil().isBefore(today))
                .findFirst().orElse(null);
    }

    private void assignPartner(CollectionRequest entity, CollectionPartner partner) {
        entity.setPartnerId(partner.getId());
        entity.setPartnerName(partner.getName());
        entity.setPartnerPhone(partner.getPhone());
        entity.setPartnerDemo(partner.isDemo());
        entity.setStatus(CollectionStatus.PARTNER_ASSIGNED);
        entity.setUpdatedAt(Instant.now());
        requestRepository.save(entity);
        event(entity, CollectionEventType.PARTNER_ASSIGNED, "Authorised collection partner assigned",
                partner.getName() + " is authorised for " + titleCase(entity.getState()) + ".", null);
    }

    // ---------------------------------------------------------------- list / get / timeline

    public PageResponse<CollectionRequestDto> list(String userId, CollectionStatus status, int page, int size) {
        UserPrincipal principal = SecurityUtils.currentUser();
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<CollectionRequest> result;
        if (principal.isAdmin()) {
            result = status == null ? requestRepository.findAll(pageable) : requestRepository.findByStatus(status, pageable);
        } else if (principal.hasRole(com.medloop.users.Role.COLLECTION_PARTNER) && principal.hasRole(com.medloop.users.Role.CONSUMER)) {
            // Dual-role user: show both household and partner views.
            result = null;
        } else if (principal.hasRole(com.medloop.users.Role.COLLECTION_PARTNER)) {
            String partnerId = userRepository.findById(userId).map(u -> u.getCollectionPartnerId()).orElse(null);
            if (partnerId == null) {
                result = Page.empty(pageable);
            } else {
                result = status == null ? requestRepository.findByPartnerId(partnerId, pageable)
                        : requestRepository.findByPartnerIdAndStatus(partnerId, status, pageable);
            }
        } else {
            List<String> householdIds = memberRepository.findByUserIdAndStatus(userId, HouseholdMember.Status.ACTIVE)
                    .stream().map(HouseholdMember::getHouseholdId).toList();
            if (householdIds.isEmpty()) {
                result = Page.empty(pageable);
            } else {
                result = status == null ? requestRepository.findByHouseholdIdIn(householdIds, pageable)
                        : requestRepository.findByHouseholdIdInAndStatus(householdIds, status, pageable);
            }
        }
        if (result == null) {
            return listCombined(userId, status, pageable);
        }
        return PageResponse.of(result, CollectionRequestDto::from);
    }

    private PageResponse<CollectionRequestDto> listCombined(String userId, CollectionStatus status, Pageable pageable) {
        List<String> householdIds = memberRepository.findByUserIdAndStatus(userId, HouseholdMember.Status.ACTIVE)
                .stream().map(HouseholdMember::getHouseholdId).toList();
        String partnerId = userRepository.findById(userId).map(u -> u.getCollectionPartnerId()).orElse(null);
        Map<String, CollectionRequest> merged = new LinkedHashMap<>();
        if (!householdIds.isEmpty()) {
            (status == null ? requestRepository.findByHouseholdIdIn(householdIds, pageable)
                    : requestRepository.findByHouseholdIdInAndStatus(householdIds, status, pageable))
                    .forEach(r -> merged.put(r.getId(), r));
        }
        if (partnerId != null) {
            (status == null ? requestRepository.findByPartnerId(partnerId, pageable)
                    : requestRepository.findByPartnerIdAndStatus(partnerId, status, pageable))
                    .forEach(r -> merged.putIfAbsent(r.getId(), r));
        }
        List<CollectionRequestDto> content = merged.values().stream()
                .sorted((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()))
                .map(CollectionRequestDto::from).toList();
        return PageResponse.ofList(content, pageable.getPageNumber(), pageable.getPageSize(), content.size());
    }

    public CollectionRequestDto get(String id, String userId) {
        CollectionRequest request = load(id);
        requireViewAccess(request, userId);
        return CollectionRequestDto.from(request);
    }

    public List<EventDto> timeline(String id, String userId) {
        CollectionRequest request = load(id);
        requireViewAccess(request, userId);
        return eventRepository.findByCollectionIdOrderByCreatedAtAsc(id).stream().map(EventDto::from).toList();
    }

    public List<PartnerDto> listPartners() {
        return partnerRepository.findAll().stream()
                .sorted((a, b) -> a.getName().compareToIgnoreCase(b.getName()))
                .map(PartnerDto::from).toList();
    }

    // ---------------------------------------------------------------- workflow transitions

    public CollectionRequestDto schedule(String id, String userId, ScheduleRequest req) {
        CollectionRequest request = load(id);
        requireAssignedPartnerOrAdmin(request, userId);
        if (request.getStatus() != CollectionStatus.PARTNER_ASSIGNED && request.getStatus() != CollectionStatus.SCHEDULED) {
            throw ApiException.conflict("INVALID_STATE", "This request cannot be scheduled in its current state ("
                    + request.getStatus() + ")");
        }
        if (req.scheduledFor().isBefore(AppClock.today())) {
            throw ApiException.badRequest("INVALID_DATE", "Choose a pickup date from today onwards");
        }
        request.setScheduledFor(req.scheduledFor());
        request.setScheduledSlot(req.slot().trim());
        request.setStatus(CollectionStatus.SCHEDULED);
        request.setUpdatedAt(Instant.now());
        request = requestRepository.save(request);
        event(request, CollectionEventType.COLLECTION_SCHEDULED, "Collection scheduled",
                "Pickup on " + req.scheduledFor() + " (" + req.slot().trim() + ")", null);
        notificationService.notifyUsers(memberUserIds(request.getHouseholdId()), NotificationType.COLLECTION_UPDATE,
                "Collection scheduled",
                "Pickup is scheduled for " + req.scheduledFor() + " (" + req.slot().trim() + "). Keep the medicines packed separately.",
                request.getHouseholdId(), null, request.getId(), null, null);
        return CollectionRequestDto.from(request);
    }

    public CollectionRequestDto handover(String id, String userId, HandoverRequest req) {
        CollectionRequest request = load(id);
        requireAssignedPartnerOrAdmin(request, userId);
        // Idempotent replay: same idempotency key or an already-collected request returns current state unchanged.
        String dedupeKey = req.idempotencyKey() == null || req.idempotencyKey().isBlank() ? null
                : request.getId() + ":HANDOVER:" + req.idempotencyKey().trim();
        if (dedupeKey != null && eventRepository.existsByDedupeKey(dedupeKey)) {
            return CollectionRequestDto.from(request);
        }
        if (request.getStatus() != CollectionStatus.SCHEDULED) {
            if (request.getStatus() == CollectionStatus.COLLECTED || request.getStatus() == CollectionStatus.RECEIVED_AT_FACILITY
                    || request.getStatus() == CollectionStatus.OUTCOME_VERIFIED) {
                return CollectionRequestDto.from(request);
            }
            throw ApiException.conflict("INVALID_STATE", "A handover can only be confirmed for a scheduled collection (current state: "
                    + request.getStatus() + ")");
        }
        request.setStatus(CollectionStatus.COLLECTED);
        request.setUpdatedAt(Instant.now());
        request = requestRepository.save(request);
        String detail = "Handover confirmed by " + request.getPartnerName() + " via " + req.method().trim().toUpperCase(Locale.ROOT)
                + (req.proofNote() == null || req.proofNote().isBlank() ? "" : " — " + req.proofNote().trim());
        event(request, CollectionEventType.HANDOVER_VERIFIED, "Collected — handover confirmed", detail, dedupeKey);

        for (CollectionItem item : request.getItems()) {
            Medicine medicine = medicineRepository.findById(item.getMedicineId()).orElse(null);
            if (medicine != null) {
                medicine.setHandedOver(true);
                medicineRepository.save(medicine);
                medicineService.recordEvent(medicine, MedicineEventType.HANDOVER_VERIFIED, "Handover verified",
                        "Handed over to " + request.getPartnerName() + ". The medicine is now in the authorised collection pathway.", userId, "COLLECTION_PARTNER");
            }
        }
        notificationService.notifyUsers(memberUserIds(request.getHouseholdId()), NotificationType.COLLECTION_UPDATE,
                "Collection handover confirmed",
                request.getPartnerName() + " has confirmed the handover. Items are now in the authorised handling pathway, not yet disposed.",
                request.getHouseholdId(), null, request.getId(), null, null);
        return CollectionRequestDto.from(request);
    }

    public CollectionRequestDto receive(String id, String userId, ReceiveRequest req) {
        CollectionRequest request = load(id);
        requireAssignedPartnerOrAdmin(request, userId);
        if (request.getStatus() == CollectionStatus.RECEIVED_AT_FACILITY || request.getStatus() == CollectionStatus.OUTCOME_VERIFIED) {
            return CollectionRequestDto.from(request);
        }
        if (request.getStatus() != CollectionStatus.COLLECTED) {
            throw ApiException.conflict("INVALID_STATE", "Only collected items can be received at a facility (current state: "
                    + request.getStatus() + ")");
        }
        request.setStatus(CollectionStatus.RECEIVED_AT_FACILITY);
        request.setUpdatedAt(Instant.now());
        request = requestRepository.save(request);
        event(request, CollectionEventType.RECEIVED_AT_FACILITY, "Received by authorised facility",
                "Received at " + req.facilityName().trim() + ". Awaiting verification of the final handling outcome.", null);
        notificationService.notifyUsers(memberUserIds(request.getHouseholdId()), NotificationType.COLLECTION_UPDATE,
                "Received by authorised facility",
                "Your items reached " + req.facilityName().trim() + ". The final disposal outcome will appear after verification.",
                request.getHouseholdId(), null, request.getId(), null, null);
        return CollectionRequestDto.from(request);
    }

    public CollectionRequestDto verifyOutcome(String id, String userId, VerifyOutcomeRequest req) {
        if (!SecurityUtils.isAdmin()) {
            throw ApiException.forbidden("Only an operations or super admin can verify disposal outcomes");
        }
        CollectionRequest request = load(id);
        if (request.getStatus() == CollectionStatus.OUTCOME_VERIFIED) {
            return CollectionRequestDto.from(request);
        }
        if (request.getStatus() != CollectionStatus.RECEIVED_AT_FACILITY) {
            throw ApiException.conflict("OUTCOME_NOT_READY",
                    "A disposal outcome can only be recorded after an authorised facility confirms receipt (current state: "
                            + request.getStatus() + ")");
        }
        String facility = req.facilityName().trim();
        DisposalOutcome outcome = new DisposalOutcome(req.method(), facility,
                req.certificateRef() == null || req.certificateRef().isBlank() ? null : req.certificateRef().trim(),
                req.notes() == null || req.notes().isBlank() ? null : req.notes().trim(),
                Instant.now(), userId);
        request.setOutcome(outcome);
        request.setStatus(CollectionStatus.OUTCOME_VERIFIED);
        request.setUpdatedAt(Instant.now());
        request = requestRepository.save(request);

        DisposalRecord record = new DisposalRecord();
        record.setCollectionId(request.getId());
        record.setHouseholdId(request.getHouseholdId());
        record.setMethod(req.method());
        record.setFacilityName(facility);
        record.setCertificateRef(outcome.certificateRef());
        record.setNotes(outcome.notes());
        record.setVerifiedBy(userId);
        record.setVerifiedAt(outcome.verifiedAt());
        disposalRecordRepository.save(record);

        event(request, CollectionEventType.OUTCOME_VERIFIED, "Final outcome verified",
                "Handling method: " + req.method().name() + " at " + facility
                        + (outcome.certificateRef() == null ? "" : " (certificate " + outcome.certificateRef() + ")"), null);
        for (CollectionItem item : request.getItems()) {
            Medicine medicine = medicineRepository.findById(item.getMedicineId()).orElse(null);
            if (medicine != null) {
                medicineService.recordEvent(medicine, MedicineEventType.OUTCOME_RECORDED, "Final handling outcome recorded",
                        req.method().name() + " at " + facility + ". Verified by operations.", userId, "OPERATIONS_ADMIN");
            }
        }
        rewardsService.award(request.getRequestedBy(), RewardEnums.Reason.COLLECTION_VERIFIED,
                RewardsService.POINTS_COLLECTION_VERIFIED, "collection:" + request.getId(),
                "Verified safe collection and disposal of household medicines");
        auditService.log("COLLECTION_OUTCOME_VERIFIED", "CollectionRequest", request.getId(),
                "Outcome " + req.method().name() + " at " + facility + " recorded for request " + request.getId());
        notificationService.notifyUser(request.getRequestedBy(), NotificationType.COLLECTION_UPDATE,
                "Final disposal outcome verified",
                "Your collection request " + request.getId().substring(Math.max(0, request.getId().length() - 6))
                        + " was verified as " + req.method().name().toLowerCase(Locale.ROOT).replace('_', ' ') + " at " + facility + ".",
                request.getHouseholdId(), null, request.getId(), null, "collection:" + request.getId() + ":outcome");
        return CollectionRequestDto.from(request);
    }

    public CollectionRequestDto cancel(String id, String userId) {
        CollectionRequest request = load(id);
        HouseholdMember member = householdService.requireMember(request.getHouseholdId(), userId);
        if (member.getRole() == HouseholdRole.VIEWER) {
            throw ApiException.forbidden("You have view-only access to this household");
        }
        if (request.getStatus() != CollectionStatus.SUBMITTED && request.getStatus() != CollectionStatus.ELIGIBILITY_REVIEW
                && request.getStatus() != CollectionStatus.PENDING_PARTNER && request.getStatus() != CollectionStatus.PARTNER_ASSIGNED
                && request.getStatus() != CollectionStatus.SCHEDULED) {
            throw ApiException.conflict("CANNOT_CANCEL", "This collection request can no longer be cancelled (current state: "
                    + request.getStatus() + ")");
        }
        request.setStatus(CollectionStatus.CANCELLED);
        request.setUpdatedAt(Instant.now());
        request = requestRepository.save(request);
        event(request, CollectionEventType.REQUEST_CANCELLED, "Request cancelled", "Cancelled by the household", null);
        return CollectionRequestDto.from(request);
    }

    // ---------------------------------------------------------------- helpers

    private CollectionRequest load(String id) {
        return requestRepository.findById(id).orElseThrow(() -> ApiException.notFound("Collection request"));
    }

    private void requireViewAccess(CollectionRequest request, String userId) {
        UserPrincipal principal = SecurityUtils.currentUser();
        if (principal.isAdmin()) return;
        boolean member = memberRepository.findByHouseholdIdAndUserId(request.getHouseholdId(), userId)
                .filter(m -> m.getStatus() == HouseholdMember.Status.ACTIVE).isPresent();
        if (member) return;
        if (principal.hasRole(com.medloop.users.Role.COLLECTION_PARTNER)) {
            String partnerId = userRepository.findById(userId).map(u -> u.getCollectionPartnerId()).orElse(null);
            if (partnerId != null && partnerId.equals(request.getPartnerId())) return;
        }
        throw ApiException.forbidden("You do not have access to this collection request");
    }

    private void requireAssignedPartnerOrAdmin(CollectionRequest request, String userId) {
        if (SecurityUtils.isAdmin()) return;
        UserPrincipal principal = SecurityUtils.currentUser();
        if (!principal.hasRole(com.medloop.users.Role.COLLECTION_PARTNER)) {
            throw ApiException.forbidden("Only the assigned collection partner or an admin can perform this action");
        }
        String partnerId = userRepository.findById(userId).map(u -> u.getCollectionPartnerId()).orElse(null);
        if (partnerId == null || !partnerId.equals(request.getPartnerId())) {
            throw ApiException.forbidden("This collection request is not assigned to your partner account");
        }
    }

    private void event(CollectionRequest request, CollectionEventType type, String label, String detail, String dedupeKey) {
        UserPrincipal principal = null;
        try {
            principal = SecurityUtils.currentUser();
        } catch (RuntimeException ignored) {
            // system-generated event
        }
        String actorRole = principal == null ? "SYSTEM" : principal.roles().stream().map(Enum::name).sorted().findFirst().orElse("SYSTEM");
        eventRepository.save(new CollectionEvent(request.getId(), type, label, detail, actorRole, dedupeKey));
    }

    private List<String> memberUserIds(String householdId) {
        return memberRepository.findByHouseholdId(householdId).stream()
                .filter(m -> m.getStatus() == HouseholdMember.Status.ACTIVE)
                .map(HouseholdMember::getUserId).filter(Objects::nonNull).toList();
    }

    private String normalizeState(String state, ComplianceConfig config) {
        if (state != null && !state.isBlank()) {
            return state.trim().toUpperCase(Locale.ROOT);
        }
        if (config.getCollectionEnabledStates() != null && !config.getCollectionEnabledStates().isEmpty()) {
            return config.getCollectionEnabledStates().get(0).trim().toUpperCase(Locale.ROOT);
        }
        return "";
    }

    private String regionNote(ComplianceConfig config, String state, boolean regionSupported) {
        if (!config.isCollectionEnabled()) {
            return "Safe collection is not currently enabled on MedLoop.";
        }
        if (regionSupported) {
            return "Safe collection is enabled for " + titleCase(state)
                    + " in this demo environment. Handovers are completed only through authorised collection partners.";
        }
        String enabled = config.getCollectionEnabledStates() == null ? "" : config.getCollectionEnabledStates().stream()
                .map(this::titleCase).collect(Collectors.joining(", "));
        return "Safe collection is not yet available in " + titleCase(state)
                + (enabled.isBlank() ? "." : ". Enabled regions: " + enabled + ".");
    }

    private String titleCase(String value) {
        if (value == null || value.isBlank()) return "your area";
        return Arrays.stream(value.trim().toLowerCase(Locale.ROOT).split("\\s+"))
                .map(w -> w.isEmpty() ? w : Character.toUpperCase(w.charAt(0)) + w.substring(1))
                .collect(Collectors.joining(" "));
    }
}
