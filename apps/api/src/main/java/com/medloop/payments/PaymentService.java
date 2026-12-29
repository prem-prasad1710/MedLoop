package com.medloop.payments;

import com.medloop.common.ApiException;
import com.medloop.notifications.NotificationService;
import com.medloop.notifications.NotificationType;
import com.medloop.orders.Order;
import com.medloop.orders.OrderPaymentInfo;
import com.medloop.orders.OrderRepository;
import com.medloop.orders.OrderStatus;
import com.medloop.orders.OrderTimeline;
import com.medloop.payments.PaymentDtos.WebhookRequest;
import com.medloop.payments.PaymentDtos.WebhookResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);

    private final PaymentRepository paymentRepository;
    private final PaymentEventRepository eventRepository;
    private final OrderRepository orderRepository;
    private final PaymentProvider paymentProvider;
    private final NotificationService notificationService;

    public PaymentService(PaymentRepository paymentRepository, PaymentEventRepository eventRepository,
                          OrderRepository orderRepository, PaymentProvider paymentProvider,
                          NotificationService notificationService) {
        this.paymentRepository = paymentRepository;
        this.eventRepository = eventRepository;
        this.orderRepository = orderRepository;
        this.paymentProvider = paymentProvider;
        this.notificationService = notificationService;
    }

    /** Canonical string that the provider signs. Kept deterministic so webhooks can be verified. */
    public static String canonical(String eventId, String paymentId, String orderId, String status) {
        return eventId + "|" + paymentId + "|" + orderId + "|" + status;
    }

    public OrderPaymentInfo createPayment(Order order) {
        Payment payment = new Payment();
        payment.setPaymentId("pay_" + UUID.randomUUID().toString().replace("-", "").substring(0, 18));
        payment.setOrderId(order.getId());
        payment.setUserId(order.getConsumerId());
        payment.setAmount(order.getTotal());
        payment.setCurrency("INR");
        payment.setStatus(PaymentStatus.CREATED);
        payment.setProvider(paymentProvider.name());
        PaymentIntent intent = paymentProvider.createIntent(order.getId(), order.getTotal(), "INR");
        payment.setProviderOrderId(intent.providerOrderId());
        payment = paymentRepository.save(payment);
        return info(payment);
    }

    public OrderPaymentInfo info(Payment payment) {
        OrderPaymentInfo info = new OrderPaymentInfo();
        info.setPaymentId(payment.getPaymentId());
        info.setStatus(payment.getStatus().name());
        info.setMethod(payment.getMethod());
        info.setProviderOrderId(payment.getProviderOrderId());
        info.setPaidAt(payment.getPaidAt());
        return info;
    }

    /**
     * Demo payment flow: simulates a signed provider callback through the same idempotent webhook
     * processing path used by real callbacks. Safe to call repeatedly: a paid order is never charged twice.
     */
    public Order pay(Order order, String method, String idempotencyKey) {
        boolean awaitingPayment = order.getStatus() == OrderStatus.AWAITING_PAYMENT
                || order.getStatus() == OrderStatus.PAYMENT_FAILED;
        if (!awaitingPayment) {
            if (order.getStatus() == OrderStatus.PAID || order.getStatus() == OrderStatus.PROCESSING
                    || order.getStatus() == OrderStatus.DISPATCHED || order.getStatus() == OrderStatus.OUT_FOR_DELIVERY
                    || order.getStatus() == OrderStatus.DELIVERED) {
                return order;
            }
            if (order.requiresPrescription() && !"APPROVED".equals(order.getPrescriptionStatus())
                    && (order.getStatus() == OrderStatus.AWAITING_PRESCRIPTION_REVIEW
                    || order.getStatus() == OrderStatus.CLARIFICATION_REQUIRED)) {
                throw ApiException.unprocessable("PRESCRIPTION_REQUIRED",
                        "A registered pharmacist must approve the prescription before this order can be paid for");
            }
            throw ApiException.conflict("ORDER_NOT_PAYABLE", "This order is not awaiting payment (current status: "
                    + order.getStatus() + ")");
        }
        // Defence in depth: the prescription gate can never be bypassed, whatever the order status was.
        if (order.requiresPrescription() && !"APPROVED".equals(order.getPrescriptionStatus())) {
            throw ApiException.unprocessable("PRESCRIPTION_REQUIRED",
                    "A registered pharmacist must approve the prescription before this order can be paid for");
        }
        String scopedKey = idempotencyKey == null || idempotencyKey.isBlank() ? null
                : order.getConsumerId() + ":" + idempotencyKey.trim();
        if (scopedKey != null) {
            var existing = paymentRepository.findByIdempotencyKey(scopedKey);
            if (existing.isPresent()) {
                return orderRepository.findById(order.getId()).orElse(order);
            }
        }
        Payment payment = paymentRepository.findFirstByOrderIdOrderByCreatedAtDesc(order.getId())
                .orElseGet(() -> {
                    OrderPaymentInfo info = createPayment(order);
                    return paymentRepository.findByPaymentId(info.getPaymentId()).orElseThrow();
                });
        if (payment.getStatus() == PaymentStatus.SUCCESS) {
            return orderRepository.findById(order.getId()).orElse(order);
        }
        payment.setMethod(method);
        if (scopedKey != null) {
            payment.setIdempotencyKey(scopedKey);
        }
        payment.setUpdatedAt(Instant.now());
        try {
            paymentRepository.save(payment);
        } catch (DuplicateKeyException ex) {
            // Same idempotency key used concurrently: return current order state.
            return orderRepository.findById(order.getId()).orElse(order);
        }
        String eventId = "evt_" + UUID.randomUUID().toString().replace("-", "").substring(0, 20);
        String payload = canonical(eventId, payment.getPaymentId(), order.getId(), "SUCCESS");
        String signature = paymentProvider.signPayload(payload);
        processWebhook(eventId, payment.getPaymentId(), order.getId(), "SUCCESS", payload, signature);
        return orderRepository.findById(order.getId()).orElseThrow();
    }

    public WebhookResponse handleWebhook(WebhookRequest request, String signature) {
        String status = request.status().trim().toUpperCase();
        if (!status.equals("SUCCESS") && !status.equals("FAILED")) {
            throw ApiException.badRequest("INVALID_STATUS", "Webhook status must be SUCCESS or FAILED");
        }
        String payload = canonical(request.eventId().trim(), request.paymentId().trim(), request.orderId().trim(), status);
        if (!paymentProvider.verifySignature(payload, signature)) {
            throw ApiException.badRequest("INVALID_SIGNATURE", "Webhook signature verification failed");
        }
        return processWebhook(request.eventId().trim(), request.paymentId().trim(), request.orderId().trim(), status, payload, signature);
    }

    private WebhookResponse processWebhook(String eventId, String paymentId, String orderId, String status,
                                           String payload, String signature) {
        if (eventRepository.existsByEventId(eventId)) {
            return new WebhookResponse(true, true);
        }
        PaymentEvent event = new PaymentEvent();
        event.setEventId(eventId);
        event.setPaymentId(paymentId);
        event.setOrderId(orderId);
        event.setStatus(status);
        try {
            eventRepository.save(event);
        } catch (DuplicateKeyException ex) {
            return new WebhookResponse(true, true);
        }

        Payment payment = paymentRepository.findByPaymentId(paymentId).orElse(null);
        if (payment == null || !payment.getOrderId().equals(orderId)) {
            log.warn("Payment webhook {} references unknown payment {} / order {}", eventId, paymentId, orderId);
            return new WebhookResponse(true, false);
        }
        Order order = orderRepository.findById(orderId).orElse(null);
        Instant now = Instant.now();

        if (status.equals("SUCCESS")) {
            if (payment.getStatus() != PaymentStatus.SUCCESS) {
                payment.setStatus(PaymentStatus.SUCCESS);
                payment.setPaidAt(now);
                payment.setUpdatedAt(now);
                paymentRepository.save(payment);
            }
            if (order != null && (order.getStatus() == OrderStatus.AWAITING_PAYMENT || order.getStatus() == OrderStatus.PAYMENT_FAILED)) {
                if (order.getPayment() == null) {
                    order.setPayment(info(payment));
                } else {
                    order.getPayment().setStatus("SUCCESS");
                    order.getPayment().setMethod(payment.getMethod());
                    order.getPayment().setPaidAt(payment.getPaidAt());
                }
                order.setStatus(OrderStatus.PAID);
                OrderTimeline.add(order, OrderStatus.PAID, "Payment successful",
                        "Payment " + paymentId + " received via " + payment.getMethod() + " (demo payment provider)");
                order.setUpdatedAt(now);
                orderRepository.save(order);
                notificationService.notifyUser(order.getConsumerId(), NotificationType.ORDER_UPDATE,
                        "Payment successful",
                        "Order " + order.getOrderNumber() + " is confirmed. " + order.getPharmacyName()
                                + " (demo pharmacy) will prepare it.",
                        null, null, null, order.getId(), "order:" + order.getId() + ":paid");
            }
        } else {
            if (payment.getStatus() == PaymentStatus.CREATED) {
                payment.setStatus(PaymentStatus.FAILED);
                payment.setUpdatedAt(now);
                paymentRepository.save(payment);
            }
            if (order != null && order.getStatus() == OrderStatus.AWAITING_PAYMENT) {
                order.setStatus(OrderStatus.PAYMENT_FAILED);
                OrderTimeline.add(order, OrderStatus.PAYMENT_FAILED, "Payment failed",
                        "The payment provider reported a failed attempt. You can try again.");
                order.setUpdatedAt(now);
                orderRepository.save(order);
            }
        }
        return new WebhookResponse(true, false);
    }

    /** Demo refund: marks a successful payment as refunded when an order is cancelled. */
    public void refund(Order order) {
        paymentRepository.findFirstByOrderIdOrderByCreatedAtDesc(order.getId()).ifPresent(payment -> {
            if (payment.getStatus() == PaymentStatus.SUCCESS) {
                payment.setStatus(PaymentStatus.REFUNDED);
                payment.setUpdatedAt(Instant.now());
                paymentRepository.save(payment);
            }
        });
    }
}
