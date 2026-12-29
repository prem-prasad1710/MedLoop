package com.medloop;

import com.fasterxml.jackson.databind.JsonNode;
import com.medloop.collection.CollectionPartner;
import com.medloop.collection.CollectionStatus;
import com.medloop.households.Household;
import com.medloop.medicines.Medicine;
import com.medloop.medicines.MedicineCategory;
import com.medloop.pharmacies.PartnerVerificationStatus;
import com.medloop.pharmacies.Pharmacy;
import com.medloop.rewards.RewardEnums;
import com.medloop.support.IntegrationTestBase;
import com.medloop.users.Role;
import com.medloop.users.User;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Critical scenarios 5, 6 and 8: collection never becomes disposal automatically,
 * returned medicines never become pharmacy stock, duplicate events never duplicate rewards.
 */
class CollectionLifecycleTests extends IntegrationTestBase {

    private record Fixture(User consumer, Household household, Medicine medicine, String consumerToken,
                            String collectorToken, String adminToken, CollectionPartner partner) {
    }

    private static final java.util.concurrent.atomic.AtomicInteger SEQ = new java.util.concurrent.atomic.AtomicInteger();

    private Fixture fixture(MedicineCategory category) throws Exception {
        int n = SEQ.incrementAndGet();
        User consumer = createUser("Collector Test", "collector-consumer" + n + "@test.in", String.format("91%08d", 20000000 + n), Role.CONSUMER);
        Household household = createHousehold(consumer, "Test Family " + n);
        Medicine medicine = saveMedicine(household, "Dolo 650", LocalDate.now().plusDays(60), 10, category);
        CollectionPartner partner = createVerifiedCollectionPartner("Verified Demo Collection Partner " + n, "KARNATAKA");
        User collector = createUser("Demo Collector", "collector-partner" + n + "@test.in", String.format("92%08d", 20000000 + n), Role.COLLECTION_PARTNER);
        collector.setCollectionPartnerId(partner.getId());
        userRepository.save(collector);
        User admin = createUser("Ops", "ops-collection" + n + "@test.in", String.format("93%08d", 20000000 + n), Role.OPERATIONS_ADMIN, Role.SUPER_ADMIN);
        return new Fixture(consumer, household, medicine, login(consumer.getEmail()), login(collector.getEmail()),
                login(admin.getEmail()), partner);
    }

    private MvcResult createCollection(Fixture f, int qty) throws Exception {
        return mockMvc.perform(post(API + "/collections").header("Authorization", f.consumerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "items", List.of(Map.of("medicineId", f.medicine().getId(), "quantity", qty,
                                        "condition", "UNUSED_SEALED")),
                                "pickupAddress", pickupAddress()))))
                .andExpect(status().isCreated())
                .andReturn();
    }

    @Test
    void scenario5_and_8_collectionOnlyBecomesDisposalAfterVerifiedFacilityOutcome_andEventsAreIdempotent() throws Exception {
        Fixture f = fixture(MedicineCategory.ANALGESIC);
        MvcResult created = createCollection(f, 2);
        String id = json.readTree(created.getResponse().getContentAsString()).get("id").asText();
        assertThat(json.readTree(created.getResponse().getContentAsString()).get("status").asText()).isEqualTo("PARTNER_ASSIGNED");

        // Submitting a request does not create a disposal record, does not award points, and does not remove the medicine yet
        assertThat(disposalRecordRepository.count()).isZero();
        assertThat(ledgerRepository.countByUserIdAndReason(f.consumer().getId(), RewardEnums.Reason.COLLECTION_VERIFIED)).isZero();
        mockMvc.perform(get(API + "/medicines").header("Authorization", f.consumerToken()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));

        // Admin cannot verify an outcome before the facility has received the items
        mockMvc.perform(post(API + "/collections/" + id + "/verify-outcome").header("Authorization", f.adminToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("method", "INCINERATION", "facilityName", "Test Facility"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("OUTCOME_NOT_READY"));

        // Consumer cannot schedule or confirm handover
        mockMvc.perform(post(API + "/collections/" + id + "/schedule").header("Authorization", f.consumerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("scheduledFor", LocalDate.now().plusDays(1).toString(), "slot", "10:00 am – 1:00 pm"))))
                .andExpect(status().isForbidden());

        // Partner schedules the pickup
        mockMvc.perform(post(API + "/collections/" + id + "/schedule").header("Authorization", f.collectorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("scheduledFor", LocalDate.now().plusDays(1).toString(), "slot", "10:00 am – 1:00 pm"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("SCHEDULED"));

        // Still no disposal recorded, and the medicine is still in the cabinet
        assertThat(disposalRecordRepository.count()).isZero();
        mockMvc.perform(post(API + "/collections/" + id + "/verify-outcome").header("Authorization", f.adminToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("method", "INCINERATION", "facilityName", "Test Facility"))))
                .andExpect(status().isConflict());

        // Handover is confirmed once, even if the partner retries with the same idempotency key
        Map<String, Object> handover = Map.of("method", "PROOF_NOTE", "proofNote", "Items sealed in a bag", "idempotencyKey", "handover-key-1");
        for (int i = 0; i < 3; i++) {
            mockMvc.perform(post(API + "/collections/" + id + "/handover").header("Authorization", f.collectorToken())
                            .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(handover)))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("COLLECTED"));
        }
        long handoverEvents = collectionEventRepository.findByCollectionIdOrderByCreatedAtAsc(id).stream()
                .filter(e -> e.getType() == com.medloop.collection.CollectionEventType.HANDOVER_VERIFIED).count();
        assertThat(handoverEvents).isEqualTo(1);

        // Medicine left the cabinet after handover, but is NOT disposed yet
        mockMvc.perform(get(API + "/medicines").header("Authorization", f.consumerToken()))
                .andExpect(jsonPath("$.totalElements").value(0));
        assertThat(disposalRecordRepository.count()).isZero();
        mockMvc.perform(post(API + "/collections/" + id + "/verify-outcome").header("Authorization", f.adminToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("method", "INCINERATION", "facilityName", "Test Facility"))))
                .andExpect(status().isConflict());

        // Facility receipt
        mockMvc.perform(post(API + "/collections/" + id + "/receive").header("Authorization", f.collectorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("facilityName", "Demo Authorised Facility"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("RECEIVED_AT_FACILITY"));
        assertThat(disposalRecordRepository.count()).isZero();

        // Consumers and collection partners cannot verify the final outcome
        Map<String, Object> outcomeBody = Map.of("method", "INCINERATION", "facilityName", "Demo Authorised Facility",
                "certificateRef", "CERT-001", "notes", "Verified in test");
        mockMvc.perform(post(API + "/collections/" + id + "/verify-outcome").header("Authorization", f.consumerToken())
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(outcomeBody)))
                .andExpect(status().isForbidden());
        mockMvc.perform(post(API + "/collections/" + id + "/verify-outcome").header("Authorization", f.collectorToken())
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(outcomeBody)))
                .andExpect(status().isForbidden());

        // Operations admin verifies the outcome — twice, idempotently
        for (int i = 0; i < 2; i++) {
            mockMvc.perform(post(API + "/collections/" + id + "/verify-outcome").header("Authorization", f.adminToken())
                            .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(outcomeBody)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("OUTCOME_VERIFIED"))
                    .andExpect(jsonPath("$.outcome.method").value("INCINERATION"));
        }

        assertThat(disposalRecordRepository.count()).isEqualTo(1);
        assertThat(disposalRecordRepository.findByCollectionId(id)).isPresent();
        // Rewards: awarded once, 50 points, for the verified outcome only
        assertThat(ledgerRepository.countByUserIdAndReason(f.consumer().getId(), RewardEnums.Reason.COLLECTION_VERIFIED)).isEqualTo(1);
        mockMvc.perform(get(API + "/rewards/balance").header("Authorization", f.consumerToken()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.balance").value(50));

        // Lifecycle passport captured the handover and the final outcome
        mockMvc.perform(get(API + "/medicines/" + f.medicine().getId() + "/passport").header("Authorization", f.consumerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.events[?(@.type == 'HANDOVER_VERIFIED')]").isNotEmpty())
                .andExpect(jsonPath("$.events[?(@.type == 'OUTCOME_RECORDED')]").isNotEmpty());
    }

    @Test
    void scenario6_householdReturnedMedicinesNeverAppearAsPharmacyStock() throws Exception {
        Fixture f = fixture(MedicineCategory.ANALGESIC);
        MvcResult created = createCollection(f, 1);
        String id = json.readTree(created.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post(API + "/collections/" + id + "/schedule").header("Authorization", f.collectorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("scheduledFor", LocalDate.now().plusDays(1).toString(), "slot", "10:00 am – 1:00 pm"))))
                .andExpect(status().isOk());
        mockMvc.perform(post(API + "/collections/" + id + "/handover").header("Authorization", f.collectorToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("method", "PROOF_NOTE", "idempotencyKey", "k-rel")))
                ).andExpect(status().isOk());

        // The medicine is flagged as handed over and removed from the cabinet listing
        Medicine stored = medicineRepository.findById(f.medicine().getId()).orElseThrow();
        assertThat(stored.isHandedOver()).isTrue();
        mockMvc.perform(get(API + "/medicines").header("Authorization", f.consumerToken()))
                .andExpect(jsonPath("$.totalElements").value(0));

        // Public marketplace search never lists it, even though another verified pharmacy exists
        Pharmacy pharmacy = createPharmacy("Verified Test Pharmacy", "LIC-REL-1", PartnerVerificationStatus.VERIFIED);
        createProduct(pharmacy, "Other Medicine", false, 30, 50);
        mockMvc.perform(get(API + "/products/search").param("q", "Dolo 650"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups").isEmpty());
        mockMvc.perform(get(API + "/products/search").param("q", "Other Medicine"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups[0].name").value("Other Medicine"));

        // No pharmacy product references the returned household item
        assertThat(productRepository.findAll()).noneMatch(p -> p.getName().equals("Dolo 650"));
        // Household cabinet records require authentication and membership; nothing publishes them publicly
        mockMvc.perform(get(API + "/medicines")).andExpect(status().isUnauthorized());
    }

    @Test
    void eligibilityRulesAndComplianceGatesAreEnforced() throws Exception {
        Fixture controlled = fixture(MedicineCategory.CONTROLLED);

        // Controlled medicines are not eligible for standard household collection
        mockMvc.perform(get(API + "/collections/eligibility")
                        .param("medicineIds", controlled.medicine().getId()).param("state", "KARNATAKA")
                        .header("Authorization", controlled.consumerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].eligible").value(false));

        mockMvc.perform(post(API + "/collections").header("Authorization", controlled.consumerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "items", List.of(Map.of("medicineId", controlled.medicine().getId(), "quantity", 1, "condition", "UNUSED_SEALED")),
                                "pickupAddress", pickupAddress()))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ITEMS_NOT_ELIGIBLE"));

        // Region not enabled for collection
        Fixture normal = fixture(MedicineCategory.ANALGESIC);
        Map<String, String> otherState = new java.util.HashMap<>(pickupAddress());
        otherState.put("state", "TAMIL NADU");
        mockMvc.perform(post(API + "/collections").header("Authorization", normal.consumerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "items", List.of(Map.of("medicineId", normal.medicine().getId(), "quantity", 1, "condition", "UNUSED_SEALED")),
                                "pickupAddress", otherState))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("REGION_NOT_SUPPORTED"));

        // Damaged items are excluded by the default demo rule
        mockMvc.perform(post(API + "/collections").header("Authorization", normal.consumerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "items", List.of(Map.of("medicineId", normal.medicine().getId(), "quantity", 1, "condition", "DAMAGED")),
                                "pickupAddress", pickupAddress()))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ITEMS_NOT_ELIGIBLE"));

        // Quantity more than recorded is rejected
        mockMvc.perform(post(API + "/collections").header("Authorization", normal.consumerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "items", List.of(Map.of("medicineId", normal.medicine().getId(), "quantity", 99, "condition", "UNUSED_SEALED")),
                                "pickupAddress", pickupAddress()))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("INVALID_QUANTITY"));

        // Super admin can switch collection off globally — the request is refused, not promised
        setCollectionEnabled(normal.adminToken(), false);
        mockMvc.perform(post(API + "/collections").header("Authorization", normal.consumerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "items", List.of(Map.of("medicineId", normal.medicine().getId(), "quantity", 1, "condition", "UNUSED_SEALED")),
                                "pickupAddress", pickupAddress()))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("COLLECTION_UNAVAILABLE"));
        mockMvc.perform(get(API + "/collections/eligibility").param("medicineIds", normal.medicine().getId())
                        .header("Authorization", normal.consumerToken()))
                .andExpect(jsonPath("$.collectionEnabled").value(false));
        setCollectionEnabled(normal.adminToken(), true);
    }

    private void setCollectionEnabled(String adminToken, boolean enabled) throws Exception {
        mockMvc.perform(put(API + "/admin/compliance").header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "collectionEnabled", enabled,
                                "collectionEnabledStates", List.of("KARNATAKA"),
                                "pharmacyOrdersEnabled", true,
                                "rewardsEnabled", true,
                                "ocrEnabled", true,
                                "prescriptionEnforcementEnabled", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.collectionEnabled").value(enabled));
    }

    @Test
    void withoutAnAuthorisedPartnerTheRequestWaits_andIsNotPromised() throws Exception {
        User consumer = createUser("No Partner User", "nopartner@test.in", "9000000025", Role.CONSUMER);
        Household household = createHousehold(consumer, "No Partner Family");
        Medicine medicine = saveMedicine(household, "Aciloc 150", LocalDate.now().plusDays(60), 5, MedicineCategory.ANALGESIC);
        String token = login(consumer.getEmail());

        MvcResult created = mockMvc.perform(post(API + "/collections").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "items", List.of(Map.of("medicineId", medicine.getId(), "quantity", 1, "condition", "UNUSED_SEALED")),
                                "pickupAddress", pickupAddress()))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING_PARTNER"))
                .andExpect(jsonPath("$.partner").doesNotExist())
                .andReturn();
        assertThat(created.getResponse().getContentAsString()).contains("PENDING_PARTNER");
        JsonNode node = json.readTree(created.getResponse().getContentAsString());
        assertThat(node.get("partner").isNull()).isTrue();
        assertThat(node.get("outcome").isNull()).isTrue();

        // Cancellation by the household is allowed before collection
        mockMvc.perform(post(API + "/collections/" + node.get("id").asText() + "/cancel").header("Authorization", token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CANCELLED"));
    }
}
