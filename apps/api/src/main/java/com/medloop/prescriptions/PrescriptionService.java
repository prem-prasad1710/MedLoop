package com.medloop.prescriptions;

import com.medloop.audit.AuditService;
import com.medloop.common.ApiException;
import com.medloop.notifications.NotificationService;
import com.medloop.notifications.NotificationType;
import com.medloop.orders.Order;
import com.medloop.orders.OrderRepository;
import com.medloop.orders.OrderStatus;
import com.medloop.orders.OrderTimeline;
import com.medloop.prescriptions.PrescriptionDtos.PrescriptionDto;
import com.medloop.prescriptions.PrescriptionDtos.ReviewRequest;
import com.medloop.prescriptions.PrescriptionDtos.StoredFile;
import com.medloop.security.SecurityUtils;
import com.medloop.security.UserPrincipal;
import com.medloop.users.Role;
import com.medloop.users.User;
import com.medloop.users.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class PrescriptionService {

    private static final Set<String> ALLOWED_TYPES = Set.of("application/pdf", "image/jpeg", "image/jpg", "image/png");

    private final PrescriptionRepository repository;
    private final FileStorage fileStorage;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final AuditService auditService;

    public PrescriptionService(PrescriptionRepository repository, FileStorage fileStorage,
                               OrderRepository orderRepository, UserRepository userRepository,
                               NotificationService notificationService, AuditService auditService) {
        this.repository = repository;
        this.fileStorage = fileStorage;
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.auditService = auditService;
    }

    public PrescriptionDto upload(MultipartFile file, String orderId) {
        String userId = SecurityUtils.currentUserId();
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("EMPTY_FILE", "Choose a prescription file to upload");
        }
        String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase();
        if (!ALLOWED_TYPES.contains(contentType)) {
            throw ApiException.badRequest("UNSUPPORTED_FILE", "Upload a PDF, JPG or PNG prescription");
        }
        if (file.getSize() > 10L * 1024 * 1024) {
            throw ApiException.badRequest("FILE_TOO_LARGE", "Prescription files must be 10 MB or smaller");
        }
        String linkedOrderId = null;
        if (orderId != null && !orderId.isBlank()) {
            Order order = orderRepository.findById(orderId).orElseThrow(() -> ApiException.notFound("Order"));
            if (!order.getConsumerId().equals(userId)) {
                throw ApiException.forbidden("You can only attach prescriptions to your own orders");
            }
            linkedOrderId = order.getId();
        }

        String key = UUID.randomUUID().toString().replace("-", "");
        String fileName = sanitizeFilename(file.getOriginalFilename());
        try {
            fileStorage.store(key, file.getBytes(), contentType);
        } catch (IOException e) {
            throw new IllegalStateException("Unable to read uploaded prescription", e);
        }

        Prescription prescription = new Prescription();
        prescription.setUploadedBy(userId);
        prescription.setOrderId(linkedOrderId);
        prescription.setFileName(fileName);
        prescription.setStorageKey(key);
        prescription.setContentType(contentType);
        prescription.setSize(file.getSize());
        prescription.setStatus(PrescriptionStatus.UPLOADED);
        prescription = repository.save(prescription);

        if (linkedOrderId != null) {
            Order order = orderRepository.findById(linkedOrderId).orElseThrow();
            boolean approvalGate = order.getStatus() == OrderStatus.AWAITING_PRESCRIPTION_REVIEW
                    || order.getStatus() == OrderStatus.CLARIFICATION_REQUIRED;
            if (approvalGate) {
                order.setPrescriptionId(prescription.getId());
                order.setPrescriptionStatus(PrescriptionStatus.UPLOADED.name());
                if (order.getStatus() == OrderStatus.CLARIFICATION_REQUIRED) {
                    order.setStatus(OrderStatus.AWAITING_PRESCRIPTION_REVIEW);
                }
                OrderTimeline.add(order, order.getStatus(), "Prescription uploaded",
                        "Waiting for a registered pharmacist to review it");
                order.setUpdatedAt(Instant.now());
                orderRepository.save(order);
            }
        }
        auditService.log("PRESCRIPTION_UPLOADED", "Prescription", prescription.getId(),
                "Prescription uploaded for private review (file content not logged)");
        return PrescriptionDto.from(prescription);
    }

    public List<PrescriptionDto> list() {
        UserPrincipal principal = SecurityUtils.currentUser();
        List<Prescription> items;
        if (principal.isAdmin()) {
            items = repository.findAll();
        } else if (principal.hasRole(Role.PHARMACIST)) {
            String pharmacyId = userRepository.findById(principal.id()).map(User::getPharmacyId).orElse(null);
            if (pharmacyId == null) {
                items = List.of();
            } else {
                List<String> orderIds = orderRepository.findByPharmacyId(pharmacyId).stream().map(Order::getId).toList();
                items = orderIds.isEmpty() ? List.of() : repository.findByOrderIdInOrderByCreatedAtDesc(orderIds);
            }
        } else {
            items = repository.findByUploadedByOrderByCreatedAtDesc(principal.id());
        }
        return items.stream().map(PrescriptionDto::from).toList();
    }

    public PrescriptionDto get(String id) {
        Prescription prescription = repository.findById(id).orElseThrow(() -> ApiException.notFound("Prescription"));
        requireAccess(prescription);
        return PrescriptionDto.from(prescription);
    }

    public StoredFile file(String id) {
        Prescription prescription = repository.findById(id).orElseThrow(() -> ApiException.notFound("Prescription"));
        requireAccess(prescription);
        byte[] content = fileStorage.load(prescription.getStorageKey());
        auditService.log("PRESCRIPTION_FILE_VIEWED", "Prescription", prescription.getId(),
                "Private prescription file streamed to an authorised user");
        return new StoredFile(content, prescription.getContentType(), prescription.getFileName());
    }

    public PrescriptionDto review(String id, ReviewRequest request) {
        UserPrincipal principal = SecurityUtils.currentUser();
        if (!principal.hasRole(Role.PHARMACIST)) {
            throw ApiException.forbidden("Only a registered pharmacist can review prescriptions");
        }
        if (request.decision() == PrescriptionStatus.UPLOADED) {
            throw ApiException.badRequest("INVALID_DECISION", "Decision must be APPROVED, REJECTED or CLARIFICATION_REQUESTED");
        }
        Prescription prescription = repository.findById(id).orElseThrow(() -> ApiException.notFound("Prescription"));
        if (prescription.getOrderId() == null) {
            throw ApiException.unprocessable("NOT_LINKED_TO_ORDER", "This prescription is not linked to an order");
        }
        Order order = orderRepository.findById(prescription.getOrderId()).orElseThrow(() -> ApiException.notFound("Order"));
        User pharmacist = userRepository.findById(principal.id()).orElseThrow();
        if (pharmacist.getPharmacyId() == null || !pharmacist.getPharmacyId().equals(order.getPharmacyId())) {
            throw ApiException.forbidden("You can only review prescriptions for orders placed with your pharmacy");
        }
        if (prescription.getStatus() == PrescriptionStatus.APPROVED || prescription.getStatus() == PrescriptionStatus.REJECTED) {
            throw ApiException.conflict("ALREADY_REVIEWED", "This prescription has already been reviewed");
        }
        String notes = request.notes() == null || request.notes().isBlank() ? null : request.notes().trim();
        if (request.decision() == PrescriptionStatus.REJECTED && notes == null) {
            throw ApiException.badRequest("NOTES_REQUIRED", "Add a reason when rejecting a prescription");
        }

        prescription.setStatus(request.decision());
        prescription.setReview(new PrescriptionReview(principal.id(), principal.fullName(), request.decision(), notes,
                Instant.now()));
        repository.save(prescription);

        order.setPrescriptionStatus(request.decision().name());
        switch (request.decision()) {
            case APPROVED -> {
                order.setStatus(OrderStatus.AWAITING_PAYMENT);
                OrderTimeline.add(order, OrderStatus.AWAITING_PAYMENT, "Prescription approved",
                        "Reviewed by " + principal.fullName() + ". Complete payment to confirm the order.");
            }
            case REJECTED -> {
                order.setStatus(OrderStatus.REJECTED);
                OrderTimeline.add(order, OrderStatus.REJECTED, "Prescription rejected", notes);
            }
            case CLARIFICATION_REQUESTED -> {
                order.setStatus(OrderStatus.CLARIFICATION_REQUIRED);
                OrderTimeline.add(order, OrderStatus.CLARIFICATION_REQUIRED, "Clarification requested",
                        notes == null ? "The pharmacist needs a clearer prescription" : notes);
            }
            default -> { }
        }
        order.setUpdatedAt(Instant.now());
        orderRepository.save(order);

        String title = switch (request.decision()) {
            case APPROVED -> "Prescription approved";
            case REJECTED -> "Prescription rejected";
            case CLARIFICATION_REQUESTED -> "Pharmacist requested clarification";
            default -> "Prescription updated";
        };
        String message = notes != null ? notes : "Order " + order.getOrderNumber() + " was updated.";
        notificationService.notifyUser(order.getConsumerId(), NotificationType.PRESCRIPTION_UPDATE, title, message,
                null, null, null, order.getId(), "prescription:" + prescription.getId() + ":" + request.decision());
        auditService.log("PRESCRIPTION_REVIEWED", "Prescription", prescription.getId(),
                "Decision " + request.decision().name() + " for order " + order.getOrderNumber());
        return PrescriptionDto.from(prescription);
    }

    private void requireAccess(Prescription prescription) {
        UserPrincipal principal = SecurityUtils.currentUser();
        if (principal.isAdmin() || prescription.getUploadedBy().equals(principal.id())) {
            return;
        }
        if (principal.hasRole(Role.PHARMACIST) && prescription.getOrderId() != null) {
            String pharmacyId = userRepository.findById(principal.id()).map(User::getPharmacyId).orElse(null);
            Order order = orderRepository.findById(prescription.getOrderId()).orElse(null);
            if (order != null && pharmacyId != null && pharmacyId.equals(order.getPharmacyId())) {
                return;
            }
        }
        throw ApiException.forbidden("You do not have access to this prescription");
    }

    private String sanitizeFilename(String original) {
        if (original == null || original.isBlank()) return "prescription";
        String base = original.replaceAll("[\\\\/]", "_").replaceAll("[^A-Za-z0-9._-]", "_");
        return base.length() > 100 ? base.substring(base.length() - 100) : base;
    }
}
