package com.medloop.orders;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class OrderDtos {

    private OrderDtos() {
    }

    public record OrderItemInput(
            @NotBlank(message = "Product is required") String productId,
            @NotNull(message = "Quantity is required")
            @Min(value = 1, message = "Quantity must be at least 1")
            @Max(value = 20, message = "Maximum 20 units per item") Integer quantity) {
    }

    public record CreateOrderRequest(
            @NotBlank(message = "Pharmacy is required") String pharmacyId,
            @NotEmpty(message = "Your cart is empty") @Valid List<OrderItemInput> items,
            @NotNull(message = "Delivery address is required") @Valid ShippingAddress deliveryAddress,
            @NotBlank(message = "Delivery option is required")
            @Pattern(regexp = "STANDARD|EXPRESS|PICKUP", message = "Choose STANDARD, EXPRESS or PICKUP") String deliveryOption,
            String prescriptionId) {
    }

    public record PayRequest(
            @NotBlank(message = "Payment method is required")
            @Pattern(regexp = "UPI|CARD|NETBANKING", message = "Choose UPI, CARD or NETBANKING") String method,
            @Size(max = 80) String idempotencyKey) {
    }

    public record UpdateStatusRequest(
            @NotNull(message = "Status is required") OrderStatus status,
            @Size(max = 300) String note) {
    }

    public record OrderItemDto(String productId, String name, String brand, String strength, String dosageForm,
                               int quantity, double unitPrice, double lineTotal, boolean prescriptionRequired) {
        public static OrderItemDto from(OrderItem i) {
            return new OrderItemDto(i.getProductId(), i.getName(), i.getBrand(), i.getStrength(), i.getDosageForm(),
                    i.getQuantity(), i.getUnitPrice(), i.getLineTotal(), i.isPrescriptionRequired());
        }
    }

    public record PaymentDto(String paymentId, String status, String method, String providerOrderId, Instant paidAt) {
        public static PaymentDto from(OrderPaymentInfo p) {
            return p == null ? null : new PaymentDto(p.getPaymentId(), p.getStatus(), p.getMethod(),
                    p.getProviderOrderId(), p.getPaidAt());
        }
    }

    public record DeliveryDto(String assignmentId, String partnerName, String status, String proof) {
        public static DeliveryDto from(OrderDeliveryInfo d) {
            return d == null ? null : new DeliveryDto(d.getAssignmentId(), d.getPartnerName(), d.getStatus(), d.getProof());
        }
    }

    public record TimelineDto(String status, String label, String note, Instant at) {
        public static TimelineDto from(OrderTimelineEntry e) {
            return new TimelineDto(e.getStatus(), e.getLabel(), e.getNote(), e.getAt());
        }
    }

    public record OrderDto(String id, String orderNumber, String consumerId, String pharmacyId, String pharmacyName,
                           List<OrderItemDto> items, double subtotal, double deliveryFee, double discount, double total,
                           OrderStatus status, ShippingAddress deliveryAddress, String deliveryOption,
                           String prescriptionId, String prescriptionStatus, PaymentDto payment, DeliveryDto delivery,
                           Instant placedAt, Instant updatedAt, List<TimelineDto> timeline, boolean demo) {
        public static OrderDto from(Order o) {
            return new OrderDto(o.getId(), o.getOrderNumber(), o.getConsumerId(), o.getPharmacyId(), o.getPharmacyName(),
                    o.getItems().stream().map(OrderItemDto::from).toList(), o.getSubtotal(), o.getDeliveryFee(),
                    o.getDiscount(), o.getTotal(), o.getStatus(), o.getDeliveryAddress(), o.getDeliveryOption(),
                    o.getPrescriptionId(), o.getPrescriptionStatus(), PaymentDto.from(o.getPayment()),
                    DeliveryDto.from(o.getDelivery()), o.getPlacedAt(), o.getUpdatedAt(),
                    o.getTimeline().stream().map(TimelineDto::from).toList(), o.isDemo());
        }
    }
}
