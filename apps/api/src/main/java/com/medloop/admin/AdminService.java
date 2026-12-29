package com.medloop.admin;

import com.medloop.admin.AdminDtos.AdminDashboardDto;
import com.medloop.admin.AdminDtos.ComplianceDto;
import com.medloop.admin.AdminDtos.ComplianceUpdateRequest;
import com.medloop.admin.AdminDtos.PartnerItemDto;
import com.medloop.admin.AdminDtos.PartnersResponse;
import com.medloop.admin.AdminDtos.VerifyPartnerRequest;
import com.medloop.audit.AuditService;
import com.medloop.collection.CollectionDtos.CollectionRequestDto;
import com.medloop.collection.CollectionPartner;
import com.medloop.collection.CollectionPartnerRepository;
import com.medloop.collection.CollectionRequestRepository;
import com.medloop.common.ApiException;
import com.medloop.common.AppClock;
import com.medloop.common.PageResponse;
import com.medloop.config.AppProperties;
import com.medloop.config.ComplianceConfig;
import com.medloop.config.ComplianceService;
import com.medloop.delivery.DeliveryPartner;
import com.medloop.delivery.DeliveryPartnerRepository;
import com.medloop.households.HouseholdRepository;
import com.medloop.medicines.Medicine;
import com.medloop.medicines.MedicineRepository;
import com.medloop.notifications.NotificationService;
import com.medloop.notifications.NotificationType;
import com.medloop.orders.OrderDtos.OrderDto;
import com.medloop.orders.OrderRepository;
import com.medloop.orders.OrderStatus;
import com.medloop.pharmacies.PartnerVerificationStatus;
import com.medloop.pharmacies.Pharmacy;
import com.medloop.pharmacies.PharmacyRepository;
import com.medloop.rewards.RewardLedgerRepository;
import com.medloop.users.Role;
import com.medloop.users.User;
import com.medloop.users.UserDtos.UserDto;
import com.medloop.users.UserRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

@Service
public class AdminService {

    private final UserRepository userRepository;
    private final HouseholdRepository householdRepository;
    private final MedicineRepository medicineRepository;
    private final CollectionRequestRepository collectionRequestRepository;
    private final CollectionPartnerRepository collectionPartnerRepository;
    private final PharmacyRepository pharmacyRepository;
    private final DeliveryPartnerRepository deliveryPartnerRepository;
    private final OrderRepository orderRepository;
    private final RewardLedgerRepository rewardLedgerRepository;
    private final AuditService auditService;
    private final ComplianceService complianceService;
    private final AppProperties properties;
    private final MongoTemplate mongoTemplate;
    private final NotificationService notificationService;

    public AdminService(UserRepository userRepository, HouseholdRepository householdRepository,
                        MedicineRepository medicineRepository, CollectionRequestRepository collectionRequestRepository,
                        CollectionPartnerRepository collectionPartnerRepository, PharmacyRepository pharmacyRepository,
                        DeliveryPartnerRepository deliveryPartnerRepository, OrderRepository orderRepository,
                        RewardLedgerRepository rewardLedgerRepository, AuditService auditService,
                        ComplianceService complianceService, AppProperties properties, MongoTemplate mongoTemplate,
                        NotificationService notificationService) {
        this.userRepository = userRepository;
        this.householdRepository = householdRepository;
        this.medicineRepository = medicineRepository;
        this.collectionRequestRepository = collectionRequestRepository;
        this.collectionPartnerRepository = collectionPartnerRepository;
        this.pharmacyRepository = pharmacyRepository;
        this.deliveryPartnerRepository = deliveryPartnerRepository;
        this.orderRepository = orderRepository;
        this.rewardLedgerRepository = rewardLedgerRepository;
        this.auditService = auditService;
        this.complianceService = complianceService;
        this.properties = properties;
        this.mongoTemplate = mongoTemplate;
        this.notificationService = notificationService;
    }

    public AdminDashboardDto dashboard() {
        List<PartnerItemDto> pending = new ArrayList<>();
        pharmacyRepository.findByVerificationStatus(PartnerVerificationStatus.PENDING)
                .forEach(p -> pending.add(pharmacyItem(p)));
        collectionPartnerRepository.findByVerificationStatus(PartnerVerificationStatus.PENDING)
                .forEach(p -> pending.add(collectionItem(p)));
        deliveryPartnerRepository.findByVerificationStatusOrderByNameAsc(PartnerVerificationStatus.PENDING)
                .forEach(p -> pending.add(deliveryItem(p)));

        List<CollectionRequestDto> recent = collectionRequestRepository
                .findAll(PageRequest.of(0, 5, Sort.by(Sort.Direction.DESC, "createdAt")))
                .map(CollectionRequestDto::from).getContent();

        return new AdminDashboardDto(
                userRepository.count(),
                householdRepository.count(),
                medicineRepository.countByRecordStatus(Medicine.RecordStatus.ACTIVE),
                collectionRequestRepository.count(),
                collectionRequestRepository.countByStatus(com.medloop.collection.CollectionStatus.OUTCOME_VERIFIED),
                pharmacyRepository.countByVerificationStatus(PartnerVerificationStatus.VERIFIED),
                pending.size(),
                orderRepository.count(),
                rewardLedgerRepository.count(),
                recent,
                pending);
    }

    public PageResponse<UserDto> users(String q, Role role, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "createdAt"));
        List<Criteria> and = new ArrayList<>();
        if (q != null && !q.isBlank()) {
            String regex = Pattern.quote(q.trim());
            and.add(new Criteria().orOperator(
                    Criteria.where("fullName").regex(regex, "i"),
                    Criteria.where("email").regex(regex, "i"),
                    Criteria.where("phone").regex(regex, "i")));
        }
        if (role != null) {
            and.add(Criteria.where("roles").is(role));
        }
        Criteria criteria = and.isEmpty() ? new Criteria() : new Criteria().andOperator(and);
        Query query = new Query(criteria).with(pageable);
        long total = mongoTemplate.count(Query.of(query).limit(-1).skip(-1), User.class);
        List<UserDto> content = mongoTemplate.find(query, User.class).stream().map(UserDto::from).toList();
        return PageResponse.ofList(content, pageable.getPageNumber(), pageable.getPageSize(), total);
    }

    public UserDto setUserStatus(String userId, boolean enabled, String reason, String actorId) {
        User user = userRepository.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        if (user.getId().equals(actorId) && !enabled) {
            throw ApiException.badRequest("CANNOT_DISABLE_SELF", "You cannot disable your own account");
        }
        if (!enabled && user.hasRole(Role.SUPER_ADMIN)) {
            throw ApiException.forbidden("Super admin accounts cannot be disabled from this screen");
        }
        user.setEnabled(enabled);
        user = userRepository.save(user);
        auditService.log(enabled ? "USER_ENABLED" : "USER_DISABLED", "User", user.getId(),
                (enabled ? "Enabled " : "Disabled ") + user.getEmail()
                        + (reason == null || reason.isBlank() ? "" : " — " + reason.trim()));
        return UserDto.from(user);
    }

    public PartnersResponse partners(String type, PartnerVerificationStatus status) {
        String normalized = type == null ? "PHARMACY" : type.trim().toUpperCase(Locale.ROOT);
        List<PartnerItemDto> items = new ArrayList<>();
        switch (normalized) {
            case "PHARMACY" -> pharmacyRepository.findAll().stream()
                    .filter(p -> status == null || p.getVerificationStatus() == status)
                    .forEach(p -> items.add(pharmacyItem(p)));
            case "COLLECTION" -> collectionPartnerRepository.findAll().stream()
                    .filter(p -> status == null || p.getVerificationStatus() == status)
                    .forEach(p -> items.add(collectionItem(p)));
            case "DELIVERY" -> deliveryPartnerRepository.findAll().stream()
                    .filter(p -> status == null || p.getVerificationStatus() == status)
                    .forEach(p -> items.add(deliveryItem(p)));
            default -> throw ApiException.badRequest("INVALID_PARTNER_TYPE", "Type must be PHARMACY, COLLECTION or DELIVERY");
        }
        items.sort((a, b) -> a.name() == null ? 1 : a.name().compareToIgnoreCase(b.name() == null ? "" : b.name()));
        return new PartnersResponse(normalized, items);
    }

    public PartnerItemDto verifyPartner(String id, VerifyPartnerRequest req) {
        String type = req.type().trim().toUpperCase(Locale.ROOT);
        String decision = req.decision().trim().toUpperCase(Locale.ROOT);
        String reason = req.reason() == null || req.reason().isBlank() ? null : req.reason().trim();
        if (!decision.equals("APPROVE") && !decision.equals("REJECT") && !decision.equals("SUSPEND")) {
            throw ApiException.badRequest("INVALID_DECISION", "Decision must be APPROVE, REJECT or SUSPEND");
        }
        if ((decision.equals("REJECT") || decision.equals("SUSPEND")) && reason == null) {
            throw ApiException.badRequest("REASON_REQUIRED", "Add a reason for rejecting or suspending a partner");
        }
        PartnerItemDto result;
        switch (type) {
            case "PHARMACY" -> {
                Pharmacy pharmacy = pharmacyRepository.findById(id).orElseThrow(() -> ApiException.notFound("Pharmacy"));
                PartnerVerificationStatus status = statusFor(decision);
                pharmacy.setVerificationStatus(status);
                pharmacy.setRejectionReason(status == PartnerVerificationStatus.VERIFIED ? null : reason);
                pharmacy.setLicenceVerified(status == PartnerVerificationStatus.VERIFIED);
                if (status == PartnerVerificationStatus.VERIFIED) {
                    LocalDate until = req.licenceVerifiedUntil() != null ? req.licenceVerifiedUntil() : pharmacy.getLicenceExpiry();
                    pharmacy.setLicenceVerifiedUntil(until);
                } else {
                    pharmacy.setLicenceVerifiedUntil(null);
                }
                Pharmacy saved = pharmacyRepository.save(pharmacy);
                notifyOwner(saved.getOwnerId(), "Pharmacy verification update",
                        "Your pharmacy " + saved.getName() + " is now " + saved.getVerificationStatus().name()
                                + (reason == null ? "." : ". Reason: " + reason),
                        "pharmacy:" + saved.getId() + ":" + decision);
                result = pharmacyItem(saved);
                auditService.log("PARTNER_" + decision + "_PHARMACY", "Pharmacy", saved.getId(),
                        "Pharmacy " + saved.getName() + " set to " + saved.getVerificationStatus()
                                + (reason == null ? "" : " — " + reason));
            }
            case "COLLECTION" -> {
                CollectionPartner partner = collectionPartnerRepository.findById(id)
                        .orElseThrow(() -> ApiException.notFound("Collection partner"));
                PartnerVerificationStatus status = statusFor(decision);
                partner.setVerificationStatus(status);
                partner.setRejectionReason(status == PartnerVerificationStatus.VERIFIED ? null : reason);
                if (status == PartnerVerificationStatus.VERIFIED && partner.getAuthorisedUntil() == null) {
                    partner.setAuthorisedUntil(req.licenceVerifiedUntil() != null ? req.licenceVerifiedUntil()
                            : AppClock.today().plusYears(1));
                }
                CollectionPartner saved = collectionPartnerRepository.save(partner);
                result = collectionItem(saved);
                auditService.log("PARTNER_" + decision + "_COLLECTION", "CollectionPartner", saved.getId(),
                        "Collection partner " + saved.getName() + " set to " + saved.getVerificationStatus()
                                + (reason == null ? "" : " — " + reason));
            }
            case "DELIVERY" -> {
                DeliveryPartner partner = deliveryPartnerRepository.findById(id)
                        .orElseThrow(() -> ApiException.notFound("Delivery partner"));
                partner.setVerificationStatus(statusFor(decision));
                DeliveryPartner saved = deliveryPartnerRepository.save(partner);
                result = deliveryItem(saved);
                auditService.log("PARTNER_" + decision + "_DELIVERY", "DeliveryPartner", saved.getId(),
                        "Delivery partner " + saved.getName() + " set to " + saved.getVerificationStatus()
                                + (reason == null ? "" : " — " + reason));
            }
            default -> throw ApiException.badRequest("INVALID_PARTNER_TYPE", "Type must be PHARMACY, COLLECTION or DELIVERY");
        }
        return result;
    }

    private PartnerVerificationStatus statusFor(String decision) {
        return switch (decision) {
            case "APPROVE" -> PartnerVerificationStatus.VERIFIED;
            case "REJECT" -> PartnerVerificationStatus.REJECTED;
            case "SUSPEND" -> PartnerVerificationStatus.SUSPENDED;
            default -> throw ApiException.badRequest("INVALID_DECISION", "Decision must be APPROVE, REJECT or SUSPEND");
        };
    }

    public PageResponse<CollectionRequestDto> collections(com.medloop.collection.CollectionStatus status, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "createdAt"));
        var result = status == null ? collectionRequestRepository.findAll(pageable)
                : collectionRequestRepository.findByStatus(status, pageable);
        return PageResponse.of(result, CollectionRequestDto::from);
    }

    public PageResponse<OrderDto> orders(OrderStatus status, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "placedAt"));
        var result = status == null ? orderRepository.findAll(pageable) : orderRepository.findByStatus(status, pageable);
        return PageResponse.of(result, OrderDto::from);
    }

    public ComplianceDto compliance() {
        ComplianceConfig c = complianceService.get();
        return new ComplianceDto(c.isCollectionEnabled(), c.getCollectionEnabledStates(), c.isPharmacyOrdersEnabled(),
                c.isRewardsEnabled(), c.isOcrEnabled(), c.isPrescriptionEnforcementEnabled(), properties.isDemoMode(),
                c.getUpdatedAt(), c.getUpdatedBy());
    }

    public ComplianceDto updateCompliance(ComplianceUpdateRequest req, String actorEmail) {
        if (req.collectionEnabledStates() != null) {
            boolean invalid = req.collectionEnabledStates().stream().anyMatch(s -> s == null || s.isBlank());
            if (invalid) {
                throw ApiException.badRequest("INVALID_STATE", "State names cannot be blank");
            }
        }
        ComplianceConfig next = new ComplianceConfig();
        next.setCollectionEnabled(req.collectionEnabled());
        next.setCollectionEnabledStates(req.collectionEnabledStates() == null ? List.of()
                : req.collectionEnabledStates().stream().map(s -> s.trim().toUpperCase(Locale.ROOT)).distinct().toList());
        next.setPharmacyOrdersEnabled(req.pharmacyOrdersEnabled());
        next.setRewardsEnabled(req.rewardsEnabled());
        next.setOcrEnabled(req.ocrEnabled());
        next.setPrescriptionEnforcementEnabled(req.prescriptionEnforcementEnabled());
        ComplianceConfig saved = complianceService.update(next, actorEmail);
        auditService.log("COMPLIANCE_CONFIG_UPDATED", "ComplianceConfig", ComplianceConfig.DEFAULT_ID,
                "collectionEnabled=" + saved.isCollectionEnabled()
                        + ", states=" + saved.getCollectionEnabledStates()
                        + ", pharmacyOrdersEnabled=" + saved.isPharmacyOrdersEnabled()
                        + ", rewardsEnabled=" + saved.isRewardsEnabled()
                        + ", ocrEnabled=" + saved.isOcrEnabled());
        return compliance();
    }

    private void notifyOwner(String userId, String title, String message, String dedupe) {
        if (userId != null) {
            notificationService.notifyUser(userId, NotificationType.SYSTEM, title, message, null, null, null, null, dedupe);
        }
    }

    private PartnerItemDto pharmacyItem(Pharmacy p) {
        return new PartnerItemDto("PHARMACY", p.getId(), p.getName(), p.getOwnerName(), p.getPhone(), p.getEmail(),
                p.getState() == null ? List.of() : List.of(p.getState()), p.getLicenceNumber(), p.getLicenceType(),
                p.getLicenceExpiry(), p.getLicenceVerifiedUntil(), p.getVerificationStatus().name(), p.getRejectionReason(),
                p.isDemo() ? "Demo data — not a real pharmacy" : null, p.isDemo(), p.getCreatedAt());
    }

    private PartnerItemDto collectionItem(CollectionPartner p) {
        return new PartnerItemDto("COLLECTION", p.getId(), p.getName(), p.getContactName(), p.getPhone(), p.getEmail(),
                p.getStates(), null, null, null, p.getAuthorisedUntil(), p.getVerificationStatus().name(),
                p.getRejectionReason(), p.getNotes(), p.isDemo(), p.getCreatedAt());
    }

    private PartnerItemDto deliveryItem(DeliveryPartner p) {
        return new PartnerItemDto("DELIVERY", p.getId(), p.getName(), p.getContactName(), p.getPhone(), p.getEmail(),
                p.getServiceStates(), null, null, null, null, p.getVerificationStatus().name(), null, null,
                p.isDemo(), p.getCreatedAt());
    }
}
