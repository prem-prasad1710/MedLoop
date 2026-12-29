package com.medloop;

import com.fasterxml.jackson.databind.JsonNode;
import com.medloop.delivery.DeliveryPartner;
import com.medloop.households.Household;
import com.medloop.orders.Order;
import com.medloop.orders.OrderRepository;
import com.medloop.payments.PaymentService;
import com.medloop.pharmacies.PartnerVerificationStatus;
import com.medloop.pharmacies.Pharmacy;
import com.medloop.pharmacies.PharmacyProduct;
import com.medloop.security.Hashing;
import com.medloop.support.IntegrationTestBase;
import com.medloop.users.Role;
import com.medloop.users.User;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Critical scenarios 3, 4 and 7: pharmacy verification gate, prescription gate, payment idempotency.
 */
class PharmacyOrderTests extends IntegrationTestBase {

    private static final String PASSWORD = "Test@1234";

    private String field(MvcResult result, String name) throws Exception {
        return json.readTree(result.getResponse().getContentAsString()).get(name).asText();
    }

    private User createConsumer(String email) {
        User consumer = createUser("Order Consumer", email, "9000000030", Role.CONSUMER);
        Household household = createHousehold(consumer, "Order Family");
        assertThat(household.getId()).isNotBlank();
        return consumer;
    }

    private Map<String, Object> orderBody(Pharmacy pharmacy, PharmacyProduct product, int qty) {
        Map<String, Object> body = new HashMap<>();
        body.put("pharmacyId", pharmacy.getId());
        body.put("items", List.of(Map.of("productId", product.getId(), "quantity", qty)));
        body.put("deliveryAddress", address());
        body.put("deliveryOption", "STANDARD");
        return body;
    }

    private String createOrder(String token, Map<String, Object> body) throws Exception {
        MvcResult result = mockMvc.perform(post(API + "/orders").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andReturn();
        return field(result, "id");
    }

    private String uploadPrescription(String token, String orderId, String filename) throws Exception {
        MockMultipartFile file = new MockMultipartFile("file", filename, "application/pdf",
                "%PDF-1.4 prescription".getBytes(StandardCharsets.UTF_8));
        MvcResult result = mockMvc.perform(multipart(API + "/prescriptions").file(file)
                        .param("orderId", orderId).header("Authorization", token))
                .andExpect(status().isCreated())
                .andReturn();
        return field(result, "id");
    }

    @Test
    void scenario3_unverifiedPharmacyCannotFulfilOrdersOrAppearPublicly() throws Exception {
        Pharmacy pending = createPharmacy("Pending Test Pharmacy", "LIC-PENDING-1", PartnerVerificationStatus.PENDING);
        PharmacyProduct product = createProduct(pending, "UniqueMed 500", false, 50.0, 10);
        User consumer = createConsumer("unverified-consumer@test.in");
        User admin = createUser("Admin", "admin-pharmacy@test.in", "9000000031", Role.OPERATIONS_ADMIN, Role.SUPER_ADMIN);
        String consumerToken = login(consumer.getEmail());
        String adminToken = login(admin.getEmail());

        // Cannot order from an unverified pharmacy
        mockMvc.perform(post(API + "/orders").header("Authorization", consumerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(orderBody(pending, product, 1))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("PHARMACY_NOT_VERIFIED"));

        // Not visible publicly in listings, details, catalogue or price comparison
        mockMvc.perform(get(API + "/pharmacies")).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '" + pending.getId() + "')]").isEmpty());
        mockMvc.perform(get(API + "/pharmacies/" + pending.getId())).andExpect(status().isNotFound());
        mockMvc.perform(get(API + "/pharmacies/" + pending.getId() + "/products")).andExpect(status().isNotFound());
        mockMvc.perform(get(API + "/products/search").param("q", "UniqueMed")).andExpect(status().isOk())
                .andExpect(jsonPath("$.groups").isEmpty());

        // Admin approves the partner — action is audited
        mockMvc.perform(post(API + "/admin/partners/" + pending.getId() + "/verify").header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("type", "PHARMACY", "decision", "APPROVE",
                                "licenceVerifiedUntil", LocalDate.now().plusYears(1).toString()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("VERIFIED"));
        assertThat(mongoTemplate.getCollection("auditLogs").countDocuments()).isGreaterThan(0);

        mockMvc.perform(get(API + "/products/search").param("q", "UniqueMed")).andExpect(status().isOk())
                .andExpect(jsonPath("$.groups[0].offers[0].pharmacyId").value(pending.getId()));
        mockMvc.perform(post(API + "/orders").header("Authorization", consumerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(orderBody(pending, product, 1))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("AWAITING_PAYMENT"));

        // Suspending the partner immediately stops new orders and public visibility
        mockMvc.perform(post(API + "/admin/partners/" + pending.getId() + "/verify").header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("type", "PHARMACY", "decision", "SUSPEND",
                                "reason", "Licence under review"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("SUSPENDED"));
        mockMvc.perform(post(API + "/orders").header("Authorization", consumerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(orderBody(pending, product, 1))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("PHARMACY_NOT_VERIFIED"));
        mockMvc.perform(get(API + "/products/search").param("q", "UniqueMed"))
                .andExpect(jsonPath("$.groups").isEmpty());
    }

    @Test
    void scenario4_prescriptionRequirementCannotBeBypassed() throws Exception {
        Pharmacy pharmacy = createPharmacy("Verified Test Pharmacy", "LIC-RX-1", PartnerVerificationStatus.VERIFIED);
        PharmacyProduct rxProduct = createProduct(pharmacy, "RxOnly 500", true, 100.0, 20);
        PharmacyProduct otcProduct = createProduct(pharmacy, "OtcComfort 500", false, 40.0, 20);
        User pharmacist = createUser("Dr. Reviewer", "reviewer@test.in", "9000000032", Role.PHARMACIST);
        pharmacist.setPharmacyId(pharmacy.getId());
        userRepository.save(pharmacist);
        User admin = createUser("Admin", "admin-rx@test.in", "9000000033", Role.OPERATIONS_ADMIN, Role.SUPER_ADMIN);
        User consumer = createConsumer("rx-consumer@test.in");
        String consumerToken = login(consumer.getEmail());
        String pharmacistToken = login(pharmacist.getEmail());
        String adminToken = login(admin.getEmail());

        // Mixed cart containing a prescription product is gated
        Map<String, Object> rxOrderBody = orderBody(pharmacy, rxProduct, 1);
        rxOrderBody.put("items", List.of(Map.of("productId", rxProduct.getId(), "quantity", 1),
                Map.of("productId", otcProduct.getId(), "quantity", 1)));
        MvcResult created = mockMvc.perform(post(API + "/orders").header("Authorization", consumerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(rxOrderBody)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("AWAITING_PRESCRIPTION_REVIEW"))
                .andExpect(jsonPath("$.prescriptionId").doesNotExist())
                .andReturn();
        String orderId = field(created, "id");

        // Cannot pay before pharmacist approval
        mockMvc.perform(post(API + "/orders/" + orderId + "/pay").header("Authorization", consumerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("method", "UPI"))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("PRESCRIPTION_REQUIRED"));

        // Upload prescription → still blocked until reviewed
        String rxId = uploadPrescription(consumerToken, orderId, "rx1.pdf");
        mockMvc.perform(post(API + "/orders/" + orderId + "/pay").header("Authorization", consumerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("method", "UPI"))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("PRESCRIPTION_REQUIRED"));

        // Consumer and admin cannot self-approve; only the pharmacy's registered pharmacist can
        mockMvc.perform(post(API + "/prescriptions/" + rxId + "/review").header("Authorization", consumerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("decision", "APPROVED"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(post(API + "/prescriptions/" + rxId + "/review").header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("decision", "APPROVED"))))
                .andExpect(status().isForbidden());

        // Pharmacist requests clarification → still blocked
        mockMvc.perform(post(API + "/prescriptions/" + rxId + "/review").header("Authorization", pharmacistToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("decision", "CLARIFICATION_REQUESTED", "notes", "Please upload a clearer copy"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CLARIFICATION_REQUESTED"));
        mockMvc.perform(post(API + "/orders/" + orderId + "/pay").header("Authorization", consumerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("method", "UPI"))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("PRESCRIPTION_REQUIRED"));

        // Re-upload a clearer prescription and approve it
        String rx2 = uploadPrescription(consumerToken, orderId, "rx2.pdf");
        mockMvc.perform(get(API + "/orders/" + orderId).header("Authorization", consumerToken))
                .andExpect(jsonPath("$.status").value("AWAITING_PRESCRIPTION_REVIEW"));
        mockMvc.perform(post(API + "/prescriptions/" + rx2 + "/review").header("Authorization", pharmacistToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("decision", "APPROVED", "notes", "Valid prescription"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("APPROVED"));
        mockMvc.perform(get(API + "/orders/" + orderId).header("Authorization", consumerToken))
                .andExpect(jsonPath("$.status").value("AWAITING_PAYMENT"));

        // Payment now succeeds and the order is paid
        mockMvc.perform(post(API + "/orders/" + orderId + "/pay").header("Authorization", consumerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("method", "UPI", "idempotencyKey", "rx-pay-1"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAID"))
                .andExpect(jsonPath("$.payment.status").value("SUCCESS"));

        // Non-prescription order goes straight to payment (and earns no reward points)
        String otcOrderId = createOrder(consumerToken, orderBody(pharmacy, otcProduct, 1));
        mockMvc.perform(post(API + "/orders/" + otcOrderId + "/pay").header("Authorization", consumerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("method", "UPI"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PAID"));
        assertThat(ledgerRepository.findByUserId(consumer.getId())).isEmpty();
        mockMvc.perform(get(API + "/rewards/balance").header("Authorization", consumerToken))
                .andExpect(jsonPath("$.balance").value(0));
    }

    @Test
    void scenario7_duplicatePaymentCallbacksNeverDuplicateChargesOrOrders() throws Exception {
        Pharmacy pharmacy = createPharmacy("Verified Test Pharmacy", "LIC-PAY-1", PartnerVerificationStatus.VERIFIED);
        PharmacyProduct product = createProduct(pharmacy, "OtcComfort 500", false, 40.0, 20);
        User consumer = createConsumer("pay-consumer@test.in");
        String token = login(consumer.getEmail());

        String orderId = createOrder(token, orderBody(pharmacy, product, 2));
        Order beforePay = orderRepository.findById(orderId).orElseThrow();
        double expectedTotal = beforePay.getTotal();
        assertThat(expectedTotal).isEqualTo(2 * 40.0 + 35.0);

        // First payment attempt
        MvcResult paid = mockMvc.perform(post(API + "/orders/" + orderId + "/pay").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("method", "UPI", "idempotencyKey", "pay-key-1"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PAID"))
                .andReturn();
        String paymentId = json.readTree(paid.getResponse().getContentAsString()).get("payment").get("paymentId").asText();

        // Retrying with the same idempotency key does not create another payment or event
        mockMvc.perform(post(API + "/orders/" + orderId + "/pay").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("method", "UPI", "idempotencyKey", "pay-key-1"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PAID"));
        assertThat(paymentRepository.findFirstByOrderIdOrderByCreatedAtDesc(orderId)).isPresent();
        assertThat(paymentRepository.count()).isEqualTo(1);
        assertThat(paymentEventRepository.count()).isEqualTo(1);

        // Provider webhook arrives twice for a new event, plus once with a bad signature
        String eventId = "evt_test_duplicate_1";
        String payload = PaymentService.canonical(eventId, paymentId, orderId, "SUCCESS");
        String signature = Hashing.hmacSha256Hex(properties.getPayment().getWebhookSecret(), payload);
        Map<String, Object> webhook = Map.of("eventId", eventId, "paymentId", paymentId, "orderId", orderId, "status", "SUCCESS");

        mockMvc.perform(post(API + "/payments/webhook").contentType(MediaType.APPLICATION_JSON)
                        .header("X-Payment-Signature", signature).content(json.writeValueAsString(webhook)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.received").value(true))
                .andExpect(jsonPath("$.duplicate").value(false));
        mockMvc.perform(post(API + "/payments/webhook").contentType(MediaType.APPLICATION_JSON)
                        .header("X-Payment-Signature", signature).content(json.writeValueAsString(webhook)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.duplicate").value(true));
        mockMvc.perform(post(API + "/payments/webhook").contentType(MediaType.APPLICATION_JSON)
                        .header("X-Payment-Signature", "invalid-signature").content(json.writeValueAsString(webhook)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_SIGNATURE"));

        // Exactly one payment, one success entry in the timeline, and the amount is unchanged
        assertThat(paymentRepository.count()).isEqualTo(1);
        assertThat(paymentRepository.findFirstByOrderIdOrderByCreatedAtDesc(orderId).orElseThrow().getAmount()).isEqualTo(expectedTotal);
        Order after = orderRepository.findById(orderId).orElseThrow();
        assertThat(after.getStatus().name()).isEqualTo("PAID");
        long successEntries = after.getTimeline().stream().filter(t -> t.getLabel().equals("Payment successful")).count();
        assertThat(successEntries).isEqualTo(1);
        assertThat(orderRepository.count()).isEqualTo(1);
    }

    @Test
    void orderFulfilmentAndDeliveryFlowWorksWithRoleChecks() throws Exception {
        Pharmacy pharmacy = createPharmacy("Verified Test Pharmacy", "LIC-FLOW-1", PartnerVerificationStatus.VERIFIED);
        PharmacyProduct product = createProduct(pharmacy, "OtcComfort 500", false, 40.0, 20);
        User pharmacyOwner = createUser("Pharmacy Owner", "pharmacy-owner@test.in", "9000000034", Role.PHARMACY_PARTNER);
        pharmacyOwner.setPharmacyId(pharmacy.getId());
        userRepository.save(pharmacyOwner);
        pharmacy.setOwnerId(pharmacyOwner.getId());
        pharmacyRepository.save(pharmacy);

        DeliveryPartner deliveryPartner = createVerifiedDeliveryPartner("Verified Demo Delivery Partner");
        User deliveryUser = createUser("Delivery Rider", "delivery-user@test.in", "9000000035", Role.DELIVERY_PARTNER);
        deliveryUser.setDeliveryPartnerId(deliveryPartner.getId());
        userRepository.save(deliveryUser);
        User otherDelivery = createUser("Other Rider", "other-rider@test.in", "9000000036", Role.DELIVERY_PARTNER);
        otherDelivery.setDeliveryPartnerId("some-other-partner");
        userRepository.save(otherDelivery);

        User consumer = createConsumer("flow-consumer@test.in");
        String consumerToken = login(consumer.getEmail());
        String pharmacyToken = login(pharmacyOwner.getEmail());
        String deliveryToken = login(deliveryUser.getEmail());

        String orderId = createOrder(consumerToken, orderBody(pharmacy, product, 1));
        mockMvc.perform(post(API + "/orders/" + orderId + "/pay").header("Authorization", consumerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("method", "CARD"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PAID"));

        // Consumer cannot mark their own order as processing/dispatched
        mockMvc.perform(post(API + "/orders/" + orderId + "/status").header("Authorization", consumerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("status", "PROCESSING"))))
                .andExpect(status().isForbidden());
        // Dispatching before processing is rejected
        mockMvc.perform(post(API + "/orders/" + orderId + "/status").header("Authorization", pharmacyToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("status", "DISPATCHED"))))
                .andExpect(status().isConflict());
        mockMvc.perform(post(API + "/orders/" + orderId + "/status").header("Authorization", pharmacyToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("status", "PROCESSING"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PROCESSING"));
        MvcResult dispatched = mockMvc.perform(post(API + "/orders/" + orderId + "/status").header("Authorization", pharmacyToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("status", "DISPATCHED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DISPATCHED"))
                .andExpect(jsonPath("$.delivery.assignmentId").isNotEmpty())
                .andReturn();
        String assignmentId = json.readTree(dispatched.getResponse().getContentAsString()).get("delivery").get("assignmentId").asText();

        // Another delivery partner cannot touch this assignment
        mockMvc.perform(post(API + "/delivery/assignments/" + assignmentId + "/accept").header("Authorization", login(otherDelivery.getEmail())))
                .andExpect(status().isForbidden());

        mockMvc.perform(get(API + "/delivery/assignments").header("Authorization", deliveryToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].status").value("ASSIGNED"));
        mockMvc.perform(post(API + "/delivery/assignments/" + assignmentId + "/accept").header("Authorization", deliveryToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ACCEPTED"));
        // Proof before out-for-delivery is rejected
        mockMvc.perform(post(API + "/delivery/assignments/" + assignmentId + "/proof").header("Authorization", deliveryToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("recipientName", "Test User"))))
                .andExpect(status().isConflict());
        mockMvc.perform(post(API + "/delivery/assignments/" + assignmentId + "/status").header("Authorization", deliveryToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("status", "PICKED_UP"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PICKED_UP"));
        mockMvc.perform(post(API + "/delivery/assignments/" + assignmentId + "/status").header("Authorization", deliveryToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("status", "OUT_FOR_DELIVERY"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("OUT_FOR_DELIVERY"));
        mockMvc.perform(get(API + "/orders/" + orderId).header("Authorization", consumerToken))
                .andExpect(jsonPath("$.status").value("OUT_FOR_DELIVERY"));

        Map<String, Object> proof = Map.of("recipientName", "Order Consumer", "note", "Handed over at the door", "idempotencyKey", "proof-1");
        for (int i = 0; i < 2; i++) {
            mockMvc.perform(post(API + "/delivery/assignments/" + assignmentId + "/proof").header("Authorization", deliveryToken)
                            .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(proof)))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DELIVERED"));
        }
        mockMvc.perform(get(API + "/orders/" + orderId).header("Authorization", consumerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DELIVERED"))
                .andExpect(jsonPath("$.delivery.proof").isNotEmpty())
                .andExpect(jsonPath("$.timeline[?(@.label == 'Delivered')]").isNotEmpty());
    }
}
