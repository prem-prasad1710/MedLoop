package com.medloop.delivery;

import com.medloop.common.ApiException;
import com.medloop.delivery.DeliveryAssignment.ProofOfHandover;
import com.medloop.delivery.DeliveryAssignment.TimelineEntry;
import com.medloop.delivery.DeliveryDtos.AssignmentDto;
import com.medloop.delivery.DeliveryDtos.ProofRequest;
import com.medloop.delivery.DeliveryDtos.StatusRequest;
import com.medloop.notifications.NotificationService;
import com.medloop.notifications.NotificationType;
import com.medloop.orders.Order;
import com.medloop.orders.OrderDeliveryInfo;
import com.medloop.orders.OrderRepository;
import com.medloop.orders.OrderStatus;
import com.medloop.orders.OrderTimeline;
import com.medloop.pharmacies.PartnerVerificationStatus;
import com.medloop.pharmacies.Pharmacy;
import com.medloop.pharmacies.PharmacyRepository;
import com.medloop.users.User;
import com.medloop.users.UserRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class DeliveryService {

    private final DeliveryAssignmentRepository assignmentRepository;
    private final DeliveryPartnerRepository partnerRepository;
    private final OrderRepository orderRepository;
    private final PharmacyRepository pharmacyRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public DeliveryService(DeliveryAssignmentRepository assignmentRepository, DeliveryPartnerRepository partnerRepository,
                           OrderRepository orderRepository, PharmacyRepository pharmacyRepository,
                           UserRepository userRepository, NotificationService notificationService) {
        this.assignmentRepository = assignmentRepository;
        this.partnerRepository = partnerRepository;
        this.orderRepository = orderRepository;
        this.pharmacyRepository = pharmacyRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    /** Creates a dispatch assignment for a dispatched order. Returns null when no verified delivery partner exists. */
    public DeliveryAssignment createAssignment(Order order) {
        Optional<DeliveryPartner> partnerOpt = partnerRepository
                .findByVerificationStatusOrderByNameAsc(PartnerVerificationStatus.VERIFIED).stream().findFirst();
        if (partnerOpt.isEmpty() || assignmentRepository.findByOrderId(order.getId()).isPresent()) {
            return null;
        }
        DeliveryPartner partner = partnerOpt.get();
        Pharmacy pharmacy = pharmacyRepository.findById(order.getPharmacyId()).orElse(null);

        DeliveryAssignment a = new DeliveryAssignment();
        a.setOrderId(order.getId());
        a.setOrderNumber(order.getOrderNumber());
        a.setDeliveryPartnerId(partner.getId());
        a.setDeliveryPartnerName(partner.getName());
        a.setConsumerId(order.getConsumerId());
        a.setPharmacyId(order.getPharmacyId());
        a.setPharmacyName(order.getPharmacyName());
        a.setPickupAddress(pharmacy == null ? order.getPharmacyName()
                : String.join(", ", pharmacy.getAddressLine(), pharmacy.getCity(), pharmacy.getState() + " " + pharmacy.getPincode()));
        a.setDropAddress(order.getDeliveryAddress().singleLine());
        a.setRecipientName(order.getDeliveryAddress().fullName());
        a.setRecipientPhone(order.getDeliveryAddress().phone());
        a.setItemsSummary(order.getItems().stream()
                .map(i -> i.getName() + " × " + i.getQuantity()).collect(Collectors.joining(", ")));
        a.setStatus(DeliveryAssignmentStatus.ASSIGNED);
        a.setDemo(partner.isDemo() || order.isDemo());
        a.setAssignedAt(Instant.now());
        a.setUpdatedAt(Instant.now());
        a.getTimeline().add(new TimelineEntry(DeliveryAssignmentStatus.ASSIGNED.name(), "Assignment received",
                "Pick up from " + order.getPharmacyName(), Instant.now()));
        DeliveryAssignment saved = assignmentRepository.save(a);

        OrderDeliveryInfo info = new OrderDeliveryInfo();
        info.setAssignmentId(saved.getId());
        info.setPartnerName(partner.getName());
        info.setStatus(saved.getStatus().name());
        order.setDelivery(info);
        orderRepository.save(order);

        partnerUser(partner.getId()).ifPresent(user -> notificationService.notifyUser(user.getId(),
                NotificationType.ORDER_UPDATE, "New delivery assignment",
                "Order " + order.getOrderNumber() + " is ready for pickup from " + order.getPharmacyName() + ".",
                null, null, null, null, "delivery:" + saved.getId() + ":assigned"));
        return saved;
    }

    public List<AssignmentDto> listAssignments(String userId, DeliveryAssignmentStatus status) {
        String partnerId = requirePartnerId(userId);
        List<DeliveryAssignment> items = status == null
                ? assignmentRepository.findByDeliveryPartnerIdOrderByAssignedAtDesc(partnerId)
                : assignmentRepository.findByDeliveryPartnerIdAndStatusOrderByAssignedAtDesc(partnerId, status);
        return items.stream().map(AssignmentDto::from).toList();
    }

    public AssignmentDto accept(String id, String userId) {
        DeliveryAssignment a = loadOwned(id, userId);
        if (a.getStatus() == DeliveryAssignmentStatus.ACCEPTED || a.getStatus() == DeliveryAssignmentStatus.PICKED_UP
                || a.getStatus() == DeliveryAssignmentStatus.OUT_FOR_DELIVERY || a.getStatus() == DeliveryAssignmentStatus.DELIVERED) {
            return AssignmentDto.from(a);
        }
        if (a.getStatus() != DeliveryAssignmentStatus.ASSIGNED) {
            throw ApiException.conflict("INVALID_STATE", "This assignment can no longer be accepted");
        }
        a.setStatus(DeliveryAssignmentStatus.ACCEPTED);
        a.getTimeline().add(new TimelineEntry("ACCEPTED", "Assignment accepted", null, Instant.now()));
        a.setUpdatedAt(Instant.now());
        return AssignmentDto.from(assignmentRepository.save(a));
    }

    public AssignmentDto updateStatus(String id, String userId, StatusRequest req) {
        DeliveryAssignment a = loadOwned(id, userId);
        String next = req.status().trim().toUpperCase(Locale.ROOT);
        String note = req.note() == null || req.note().isBlank() ? null : req.note().trim();
        switch (next) {
            case "PICKED_UP" -> {
                if (a.getStatus() != DeliveryAssignmentStatus.ACCEPTED && a.getStatus() != DeliveryAssignmentStatus.ASSIGNED) {
                    throw ApiException.conflict("INVALID_STATE", "Accept the assignment before marking it picked up");
                }
                a.setStatus(DeliveryAssignmentStatus.PICKED_UP);
                a.getTimeline().add(new TimelineEntry("PICKED_UP", "Picked up from pharmacy", note, Instant.now()));
            }
            case "OUT_FOR_DELIVERY" -> {
                if (a.getStatus() != DeliveryAssignmentStatus.PICKED_UP && a.getStatus() != DeliveryAssignmentStatus.ACCEPTED) {
                    throw ApiException.conflict("INVALID_STATE", "Mark the order picked up before starting delivery");
                }
                a.setStatus(DeliveryAssignmentStatus.OUT_FOR_DELIVERY);
                a.getTimeline().add(new TimelineEntry("OUT_FOR_DELIVERY", "Out for delivery", note, Instant.now()));
                orderRepository.findById(a.getOrderId()).ifPresent(order -> {
                    if (order.getStatus() == OrderStatus.DISPATCHED || order.getStatus() == OrderStatus.PROCESSING) {
                        order.setStatus(OrderStatus.OUT_FOR_DELIVERY);
                        OrderTimeline.add(order, OrderStatus.OUT_FOR_DELIVERY, "Out for delivery",
                                "Your order is on the way with " + a.getDeliveryPartnerName() + ".");
                        order.setUpdatedAt(Instant.now());
                        syncDelivery(order, a);
                        orderRepository.save(order);
                        notificationService.notifyUser(order.getConsumerId(), NotificationType.ORDER_UPDATE,
                                "Order out for delivery", "Order " + order.getOrderNumber() + " is on its way.",
                                null, null, null, order.getId(), null);
                    }
                });
            }
            case "FAILED" -> {
                if (a.getStatus() == DeliveryAssignmentStatus.DELIVERED || a.getStatus() == DeliveryAssignmentStatus.FAILED) {
                    throw ApiException.conflict("INVALID_STATE", "This assignment is already closed");
                }
                a.setStatus(DeliveryAssignmentStatus.FAILED);
                a.getTimeline().add(new TimelineEntry("FAILED", "Delivery attempt failed", note, Instant.now()));
                orderRepository.findById(a.getOrderId()).ifPresent(order -> {
                    OrderTimeline.add(order, order.getStatus(), "Delivery attempt failed",
                            note == null ? "The delivery partner could not complete the delivery." : note);
                    order.setUpdatedAt(Instant.now());
                    syncDelivery(order, a);
                    orderRepository.save(order);
                });
            }
            default -> throw ApiException.badRequest("INVALID_STATUS", "Status must be PICKED_UP, OUT_FOR_DELIVERY or FAILED");
        }
        a.setUpdatedAt(Instant.now());
        return AssignmentDto.from(assignmentRepository.save(a));
    }

    public AssignmentDto submitProof(String id, String userId, ProofRequest req) {
        DeliveryAssignment a = loadOwned(id, userId);
        if (a.getStatus() == DeliveryAssignmentStatus.DELIVERED) {
            return AssignmentDto.from(a); // idempotent replay
        }
        if (a.getStatus() != DeliveryAssignmentStatus.OUT_FOR_DELIVERY) {
            throw ApiException.conflict("INVALID_STATE", "Mark the order out for delivery before recording handover proof");
        }
        String note = req.note() == null || req.note().isBlank() ? null : req.note().trim();
        a.setStatus(DeliveryAssignmentStatus.DELIVERED);
        a.setProof(new ProofOfHandover(req.recipientName().trim(), note, Instant.now()));
        a.getTimeline().add(new TimelineEntry("DELIVERED", "Delivered — handover proof recorded",
                "Received by " + req.recipientName().trim() + (note == null ? "" : " — " + note), Instant.now()));
        a.setUpdatedAt(Instant.now());
        assignmentRepository.save(a);

        orderRepository.findById(a.getOrderId()).ifPresent(order -> {
            order.setStatus(OrderStatus.DELIVERED);
            OrderTimeline.add(order, OrderStatus.DELIVERED, "Delivered",
                    "Handover recorded with " + a.getDeliveryPartnerName() + " (recipient: " + req.recipientName().trim() + ")");
            order.setUpdatedAt(Instant.now());
            syncDelivery(order, a);
            orderRepository.save(order);
            notificationService.notifyUser(order.getConsumerId(), NotificationType.ORDER_UPDATE,
                    "Order delivered", "Order " + order.getOrderNumber() + " was delivered successfully.",
                    null, null, null, order.getId(), "order:" + order.getId() + ":delivered");
        });
        return AssignmentDto.from(a);
    }

    private void syncDelivery(Order order, DeliveryAssignment a) {
        OrderDeliveryInfo info = order.getDelivery() == null ? new OrderDeliveryInfo() : order.getDelivery();
        info.setAssignmentId(a.getId());
        info.setPartnerName(a.getDeliveryPartnerName());
        info.setStatus(a.getStatus().name());
        if (a.getProof() != null) {
            info.setProof("Received by " + a.getProof().recipientName());
        }
        order.setDelivery(info);
    }

    private String requirePartnerId(String userId) {
        User user = userRepository.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        if (user.getDeliveryPartnerId() == null) {
            throw ApiException.forbidden("No delivery partner is linked to your account");
        }
        return user.getDeliveryPartnerId();
    }

    private DeliveryAssignment loadOwned(String id, String userId) {
        DeliveryAssignment a = assignmentRepository.findById(id).orElseThrow(() -> ApiException.notFound("Assignment"));
        String partnerId = requirePartnerId(userId);
        if (!partnerId.equals(a.getDeliveryPartnerId())) {
            throw ApiException.forbidden("This assignment is not assigned to you");
        }
        return a;
    }

    private Optional<User> partnerUser(String partnerId) {
        return userRepository.findFirstByDeliveryPartnerId(partnerId);
    }
}
