package com.medloop.orders;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Document("orders")
@CompoundIndex(name = "order_consumer_status_idx", def = "{'consumerId': 1, 'status': 1}")
@CompoundIndex(name = "order_pharmacy_status_idx", def = "{'pharmacyId': 1, 'status': 1}")
public class Order {

    @Id
    private String id;

    @Indexed(unique = true)
    private String orderNumber;

    @Indexed
    private String consumerId;

    @Indexed
    private String pharmacyId;
    private String pharmacyName;

    private List<OrderItem> items = new ArrayList<>();

    private double subtotal;
    private double deliveryFee;
    private double discount;
    private double total;

    @Indexed
    private OrderStatus status;

    private ShippingAddress deliveryAddress;
    private String deliveryOption;

    private String prescriptionId;
    private String prescriptionStatus;

    private OrderPaymentInfo payment;
    private OrderDeliveryInfo delivery;

    private Instant placedAt = Instant.now();
    private Instant updatedAt = Instant.now();

    private List<OrderTimelineEntry> timeline = new ArrayList<>();

    private boolean demo = false;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getOrderNumber() {
        return orderNumber;
    }

    public void setOrderNumber(String orderNumber) {
        this.orderNumber = orderNumber;
    }

    public String getConsumerId() {
        return consumerId;
    }

    public void setConsumerId(String consumerId) {
        this.consumerId = consumerId;
    }

    public String getPharmacyId() {
        return pharmacyId;
    }

    public void setPharmacyId(String pharmacyId) {
        this.pharmacyId = pharmacyId;
    }

    public String getPharmacyName() {
        return pharmacyName;
    }

    public void setPharmacyName(String pharmacyName) {
        this.pharmacyName = pharmacyName;
    }

    public List<OrderItem> getItems() {
        return items;
    }

    public void setItems(List<OrderItem> items) {
        this.items = items;
    }

    public double getSubtotal() {
        return subtotal;
    }

    public void setSubtotal(double subtotal) {
        this.subtotal = subtotal;
    }

    public double getDeliveryFee() {
        return deliveryFee;
    }

    public void setDeliveryFee(double deliveryFee) {
        this.deliveryFee = deliveryFee;
    }

    public double getDiscount() {
        return discount;
    }

    public void setDiscount(double discount) {
        this.discount = discount;
    }

    public double getTotal() {
        return total;
    }

    public void setTotal(double total) {
        this.total = total;
    }

    public OrderStatus getStatus() {
        return status;
    }

    public void setStatus(OrderStatus status) {
        this.status = status;
    }

    public ShippingAddress getDeliveryAddress() {
        return deliveryAddress;
    }

    public void setDeliveryAddress(ShippingAddress deliveryAddress) {
        this.deliveryAddress = deliveryAddress;
    }

    public String getDeliveryOption() {
        return deliveryOption;
    }

    public void setDeliveryOption(String deliveryOption) {
        this.deliveryOption = deliveryOption;
    }

    public String getPrescriptionId() {
        return prescriptionId;
    }

    public void setPrescriptionId(String prescriptionId) {
        this.prescriptionId = prescriptionId;
    }

    public String getPrescriptionStatus() {
        return prescriptionStatus;
    }

    public void setPrescriptionStatus(String prescriptionStatus) {
        this.prescriptionStatus = prescriptionStatus;
    }

    public OrderPaymentInfo getPayment() {
        return payment;
    }

    public void setPayment(OrderPaymentInfo payment) {
        this.payment = payment;
    }

    public OrderDeliveryInfo getDelivery() {
        return delivery;
    }

    public void setDelivery(OrderDeliveryInfo delivery) {
        this.delivery = delivery;
    }

    public Instant getPlacedAt() {
        return placedAt;
    }

    public void setPlacedAt(Instant placedAt) {
        this.placedAt = placedAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    public List<OrderTimelineEntry> getTimeline() {
        return timeline;
    }

    public void setTimeline(List<OrderTimelineEntry> timeline) {
        this.timeline = timeline;
    }

    public boolean isDemo() {
        return demo;
    }

    public void setDemo(boolean demo) {
        this.demo = demo;
    }

    public boolean requiresPrescription() {
        return items.stream().anyMatch(OrderItem::isPrescriptionRequired);
    }
}
