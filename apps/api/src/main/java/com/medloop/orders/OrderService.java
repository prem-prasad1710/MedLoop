package com.medloop.orders;

import com.medloop.audit.AuditService;
import com.medloop.common.ApiException;
import com.medloop.common.PageResponse;
import com.medloop.config.ComplianceService;
import com.medloop.delivery.DeliveryService;
import com.medloop.notifications.NotificationService;
import com.medloop.notifications.NotificationType;
import com.medloop.orders.OrderDtos.CreateOrderRequest;
import com.medloop.orders.OrderDtos.OrderDto;
import com.medloop.orders.OrderDtos.OrderItemInput;
import com.medloop.orders.OrderDtos.PayRequest;
import com.medloop.orders.OrderDtos.UpdateStatusRequest;
import com.medloop.payments.PaymentService;
import com.medloop.pharmacies.Pharmacy;
import com.medloop.pharmacies.PharmacyProduct;
import com.medloop.pharmacies.PharmacyProductRepository;
import com.medloop.pharmacies.PharmacyService;
import com.medloop.prescriptions.Prescription;
import com.medloop.prescriptions.PrescriptionRepository;
import com.medloop.prescriptions.PrescriptionStatus;
import com.medloop.security.SecurityUtils;
import com.medloop.security.UserPrincipal;
import com.medloop.users.Role;
import com.medloop.users.User;
import com.medloop.users.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class OrderService {

    private static final double EXPRESS_SURCHARGE = 40.0;
    private static final String ORDER_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final OrderRepository orderRepository;
    private final PharmacyService pharmacyService;
    private final PharmacyProductRepository productRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final PaymentService paymentService;
    private final DeliveryService deliveryService;
    private final NotificationService notificationService;
    private final ComplianceService complianceService;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final SecureRandom random = new SecureRandom();

    public OrderService(OrderRepository orderRepository, PharmacyService pharmacyService,
                        PharmacyProductRepository productRepository, PrescriptionRepository prescriptionRepository,
                        PaymentService paymentService, DeliveryService deliveryService,
                        NotificationService notificationService, ComplianceService complianceService,
                        UserRepository userRepository, AuditService auditService) {
        this.orderRepository = orderRepository;
        this.pharmacyService = pharmacyService;
        this.productRepository = productRepository;
        this.prescriptionRepository = prescriptionRepository;
        this.paymentService = paymentService;
        this.deliveryService = deliveryService;
        this.notificationService = notificationService;
        this.complianceService = complianceService;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    public OrderDto create(String userId, CreateOrderRequest req) {
        if (!complianceService.get().isPharmacyOrdersEnabled()) {
            throw ApiException.unprocessable("PHARMACY_ORDERS_DISABLED", "Pharmacy ordering is not available right now");
        }
        Pharmacy pharmacy = pharmacyService.requireSellablePharmacy(req.pharmacyId());
        String option = req.deliveryOption().trim().toUpperCase(Locale.ROOT);
        if (!option.equals("STANDARD") && !option.equals("EXPRESS") && !option.equals("PICKUP")) {
            throw ApiException.badRequest("INVALID_DELIVERY_OPTION", "Choose STANDARD, EXPRESS or PICKUP");
        }
        if (!option.equals("PICKUP") && !pharmacy.isDeliveryAvailable()) {
            throw ApiException.unprocessable("DELIVERY_UNAVAILABLE",
                    "This pharmacy does not offer delivery yet. Choose pickup at the pharmacy instead.");
        }

        Set<String> seen = new HashSet<>();
        List<OrderItem> items = new java.util.ArrayList<>();
        double subtotal = 0;
        for (OrderItemInput input : req.items()) {
            if (!seen.add(input.productId())) {
                throw ApiException.badRequest("DUPLICATE_ITEM", "Each product can only appear once in an order");
            }
            PharmacyProduct product = productRepository.findById(input.productId())
                    .orElseThrow(() -> ApiException.notFound("Product"));
            if (!product.getPharmacyId().equals(pharmacy.getId())) {
                throw ApiException.badRequest("PRODUCT_NOT_FROM_PHARMACY", "A product in your cart is not sold by this pharmacy");
            }
            if (!product.isActive()) {
                throw ApiException.unprocessable("PRODUCT_UNAVAILABLE", product.getName() + " is no longer available");
            }
            if (product.getStock() < input.quantity()) {
                throw ApiException.unprocessable("INSUFFICIENT_STOCK", product.getName() + " has only "
                        + product.getStock() + " unit(s) in stock");
            }
            OrderItem item = new OrderItem();
            item.setProductId(product.getId());
            item.setName(product.getName());
            item.setBrand(product.getBrand());
            item.setStrength(product.getStrength());
            item.setDosageForm(product.getDosageForm());
            item.setQuantity(input.quantity());
            item.setUnitPrice(round2(product.getPrice()));
            item.setLineTotal(round2(product.getPrice() * input.quantity()));
            item.setPrescriptionRequired(product.isPrescriptionRequired());
            items.add(item);
            subtotal = round2(subtotal + item.getLineTotal());
        }
        if (subtotal < pharmacy.getMinOrderValue()) {
            throw ApiException.unprocessable("MIN_ORDER_VALUE", "Minimum order value at this pharmacy is ₹"
                    + round2(pharmacy.getMinOrderValue()));
        }
        double deliveryFee = switch (option) {
            case "PICKUP" -> 0;
            case "EXPRESS" -> round2(pharmacy.getDeliveryFee() + EXPRESS_SURCHARGE);
            default -> round2(pharmacy.getDeliveryFee());
        };
        boolean hasRx = items.stream().anyMatch(OrderItem::isPrescriptionRequired);

        Order order = new Order();
        order.setOrderNumber(nextOrderNumber());
        order.setConsumerId(userId);
        order.setPharmacyId(pharmacy.getId());
        order.setPharmacyName(pharmacy.getName());
        order.setItems(items);
        order.setSubtotal(subtotal);
        order.setDeliveryFee(deliveryFee);
        order.setDiscount(0);
        order.setTotal(round2(subtotal + deliveryFee));
        order.setDeliveryAddress(req.deliveryAddress());
        order.setDeliveryOption(option);
        order.setDemo(pharmacy.isDemo());
        order.setStatus(hasRx ? OrderStatus.AWAITING_PRESCRIPTION_REVIEW : OrderStatus.AWAITING_PAYMENT);
        order.setPlacedAt(Instant.now());
        order.setUpdatedAt(Instant.now());

        Prescription linked = null;
        if (hasRx) {
            if (req.prescriptionId() != null && !req.prescriptionId().isBlank()) {
                Prescription rx = prescriptionRepository.findById(req.prescriptionId())
                        .orElseThrow(() -> ApiException.notFound("Prescription"));
                if (!rx.getUploadedBy().equals(userId)) {
                    throw ApiException.forbidden("You can only use your own prescription");
                }
                if (rx.getOrderId() != null && !rx.getOrderId().isBlank()) {
                    throw ApiException.conflict("PRESCRIPTION_ALREADY_USED",
                            "This prescription is already linked to another order. Upload a fresh prescription for a new order.");
                }
                if (rx.getStatus() == PrescriptionStatus.APPROVED || rx.getStatus() == PrescriptionStatus.REJECTED) {
                    throw ApiException.conflict("PRESCRIPTION_NOT_USABLE", "Upload a fresh prescription for this order");
                }
                linked = rx;
                order.setPrescriptionId(rx.getId());
                order.setPrescriptionStatus(rx.getStatus().name());
            }
            order.setPrescriptionStatus(order.getPrescriptionStatus() == null ? "PENDING_UPLOAD" : order.getPrescriptionStatus());
            OrderTimeline.add(order, order.getStatus(), "Order placed",
                    linked == null ? "Upload your prescription so a registered pharmacist can review it"
                            : "Waiting for a registered pharmacist to review your prescription");
        } else {
            OrderTimeline.add(order, order.getStatus(), "Order placed", "Complete payment to confirm your order");
        }
        order = orderRepository.save(order);

        if (linked != null) {
            linked.setOrderId(order.getId());
            prescriptionRepository.save(linked);
        }
        order.setPayment(paymentService.createPayment(order));
        order = orderRepository.save(order);

        notificationService.notifyUser(userId, NotificationType.ORDER_UPDATE,
                "Order placed", "Order " + order.getOrderNumber() + " was sent to " + pharmacy.getName() + ".",
                null, null, null, order.getId(), "order:" + order.getId() + ":placed");
        return OrderDto.from(order);
    }

    public PageResponse<OrderDto> list(String userId, OrderStatus status, int page, int size) {
        UserPrincipal principal = SecurityUtils.currentUser();
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "placedAt"));
        Page<Order> result;
        if (principal.isAdmin()) {
            result = status == null ? orderRepository.findAll(pageable) : orderRepository.findByStatus(status, pageable);
        } else {
            User user = userRepository.findById(userId).orElseThrow();
            boolean pharmacySide = (principal.hasRole(Role.PHARMACY_PARTNER) || principal.hasRole(Role.PHARMACIST))
                    && user.getPharmacyId() != null;
            if (pharmacySide) {
                result = status == null ? orderRepository.findByPharmacyId(user.getPharmacyId(), pageable)
                        : orderRepository.findByPharmacyIdAndStatus(user.getPharmacyId(), status, pageable);
            } else {
                result = status == null ? orderRepository.findByConsumerId(userId, pageable)
                        : orderRepository.findByConsumerIdAndStatus(userId, status, pageable);
            }
        }
        return PageResponse.of(result, OrderDto::from);
    }

    public OrderDto get(String id, String userId) {
        Order order = load(id);
        requireViewAccess(order, userId);
        return OrderDto.from(order);
    }

    public OrderDto cancel(String id, String userId) {
        Order order = load(id);
        if (!order.getConsumerId().equals(userId)) {
            throw ApiException.forbidden("Only the customer who placed this order can cancel it");
        }
        OrderStatus status = order.getStatus();
        boolean cancellable = status == OrderStatus.AWAITING_PRESCRIPTION_REVIEW || status == OrderStatus.CLARIFICATION_REQUIRED
                || status == OrderStatus.AWAITING_PAYMENT || status == OrderStatus.PAYMENT_FAILED
                || status == OrderStatus.PAID || status == OrderStatus.PROCESSING;
        if (!cancellable) {
            throw ApiException.conflict("CANNOT_CANCEL", "This order can no longer be cancelled (current status: " + status + ")");
        }
        // Return reserved stock to the pharmacy catalogue.
        for (OrderItem item : order.getItems()) {
            productRepository.findById(item.getProductId()).ifPresent(product -> {
                product.setStock(product.getStock() + item.getQuantity());
                productRepository.save(product);
            });
        }
        boolean wasPaid = order.getPayment() != null && "SUCCESS".equals(order.getPayment().getStatus());
        if (wasPaid) {
            paymentService.refund(order);
            order.getPayment().setStatus("REFUNDED");
        }
        order.setStatus(OrderStatus.CANCELLED);
        OrderTimeline.add(order, OrderStatus.CANCELLED, "Order cancelled",
                wasPaid ? "Cancelled by the customer. Demo refund initiated to the original payment method."
                        : "Cancelled by the customer");
        order.setUpdatedAt(Instant.now());
        order = orderRepository.save(order);
        notificationService.notifyUser(userId, NotificationType.ORDER_UPDATE,
                "Order cancelled", "Order " + order.getOrderNumber() + " was cancelled.", null, null, null,
                order.getId(), "order:" + order.getId() + ":cancelled");
        return OrderDto.from(order);
    }

    public OrderDto pay(String id, String userId, PayRequest req) {
        Order order = load(id);
        if (!order.getConsumerId().equals(userId)) {
            throw ApiException.forbidden("Only the customer who placed this order can pay for it");
        }
        Order updated = paymentService.pay(order, req.method().trim().toUpperCase(Locale.ROOT), req.idempotencyKey());
        return OrderDto.from(updated);
    }

    public OrderDto updateStatus(String id, String userId, UpdateStatusRequest req) {
        Order order = load(id);
        UserPrincipal principal = SecurityUtils.currentUser();
        User user = userRepository.findById(userId).orElseThrow();
        boolean ownsPharmacy = user.getPharmacyId() != null && user.getPharmacyId().equals(order.getPharmacyId());
        if (!ownsPharmacy || principal.hasRole(Role.CONSUMER) && !principal.hasRole(Role.PHARMACY_PARTNER) && !principal.isAdmin()) {
            if (!principal.isAdmin()) {
                throw ApiException.forbidden("Only the pharmacy that received this order can update its fulfilment status");
            }
        }
        String note = req.note() == null || req.note().isBlank() ? null : req.note().trim();
        switch (req.status()) {
            case PROCESSING -> {
                if (order.getStatus() != OrderStatus.PAID) {
                    throw ApiException.conflict("INVALID_STATE", "Only paid orders can move to processing (current status: "
                            + order.getStatus() + ")");
                }
                order.setStatus(OrderStatus.PROCESSING);
                OrderTimeline.add(order, OrderStatus.PROCESSING, "Pharmacy is preparing your order",
                        note == null ? "The pharmacy has started preparing your medicines." : note);
            }
            case DISPATCHED -> {
                if (order.getStatus() != OrderStatus.PROCESSING) {
                    throw ApiException.conflict("INVALID_STATE", "Move the order to processing before dispatching (current status: "
                            + order.getStatus() + ")");
                }
                boolean pickup = "PICKUP".equals(order.getDeliveryOption());
                order.setStatus(OrderStatus.DISPATCHED);
                OrderTimeline.add(order, OrderStatus.DISPATCHED, pickup ? "Ready for pickup" : "Dispatched",
                        pickup ? "Collect from " + order.getPharmacyName() + " with your order number."
                                : (note == null ? "Handed to the delivery partner." : note));
                if (!pickup) {
                    var assignment = deliveryService.createAssignment(order);
                    if (assignment == null) {
                        OrderTimeline.add(order, OrderStatus.DISPATCHED, "Awaiting delivery dispatch",
                                "No verified delivery partner is available right now. Operations will dispatch manually.");
                    }
                }
            }
            default -> throw ApiException.badRequest("INVALID_STATUS", "Status must be PROCESSING or DISPATCHED");
        }
        order.setUpdatedAt(Instant.now());
        order = orderRepository.save(order);
        notificationService.notifyUser(order.getConsumerId(), NotificationType.ORDER_UPDATE,
                req.status() == OrderStatus.PROCESSING ? "Order being prepared" : ("PICKUP".equals(order.getDeliveryOption()) ? "Order ready for pickup" : "Order dispatched"),
                "Order " + order.getOrderNumber() + " status: " + order.getStatus(),
                null, null, null, order.getId(), "order:" + order.getId() + ":" + req.status());
        auditService.log("ORDER_STATUS_UPDATED", "Order", order.getId(),
                "Status changed to " + order.getStatus() + " for order " + order.getOrderNumber());
        return OrderDto.from(order);
    }

    private void requireViewAccess(Order order, String userId) {
        UserPrincipal principal = SecurityUtils.currentUser();
        if (principal.isAdmin() || order.getConsumerId().equals(userId)) {
            return;
        }
        User user = userRepository.findById(userId).orElse(null);
        if (user != null && user.getPharmacyId() != null && user.getPharmacyId().equals(order.getPharmacyId())) {
            return;
        }
        throw ApiException.forbidden("You do not have access to this order");
    }

    private Order load(String id) {
        return orderRepository.findById(id).orElseThrow(() -> ApiException.notFound("Order"));
    }

    private String nextOrderNumber() {
        for (int i = 0; i < 10; i++) {
            StringBuilder sb = new StringBuilder("ML-");
            for (int j = 0; j < 6; j++) {
                sb.append(ORDER_CHARS.charAt(random.nextInt(ORDER_CHARS.length())));
            }
            String candidate = sb.toString();
            if (!orderRepository.existsByOrderNumber(candidate)) {
                return candidate;
            }
        }
        return "ML-" + System.currentTimeMillis();
    }

    private double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
