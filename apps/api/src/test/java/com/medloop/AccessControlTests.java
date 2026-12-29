package com.medloop;

import com.fasterxml.jackson.databind.JsonNode;
import com.medloop.households.Household;
import com.medloop.households.HouseholdRole;
import com.medloop.medicines.Medicine;
import com.medloop.medicines.MedicineCategory;
import com.medloop.pharmacies.PartnerVerificationStatus;
import com.medloop.pharmacies.Pharmacy;
import com.medloop.pharmacies.PharmacyProduct;
import com.medloop.support.IntegrationTestBase;
import com.medloop.users.Role;
import com.medloop.users.User;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Critical scenarios 1, 2 and 10 plus role-escalation checks.
 */
class AccessControlTests extends IntegrationTestBase {

    @Test
    void scenario1_userCannotAccessAnotherHouseholdsMedicineRecords() throws Exception {
        User owner = createUser("House Owner", "owner@test.in", "9000000001", Role.CONSUMER);
        User stranger = createUser("Stranger", "stranger@test.in", "9000000002", Role.CONSUMER);
        Household household = createHousehold(owner, "Owner Family");
        Medicine medicine = saveMedicine(household, "Dolo 650", LocalDate.now().plusDays(100), 5, MedicineCategory.ANALGESIC);
        String ownerToken = login(owner.getEmail());
        String strangerToken = login(stranger.getEmail());

        // Owner can read
        mockMvc.perform(get(API + "/medicines/" + medicine.getId()).header("Authorization", ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Dolo 650"));

        // Stranger cannot read, list, update, delete, view passport, or list household inventory
        mockMvc.perform(get(API + "/medicines/" + medicine.getId()).header("Authorization", strangerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get(API + "/medicines").param("householdId", household.getId()).header("Authorization", strangerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(put(API + "/medicines/" + medicine.getId()).header("Authorization", strangerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(createMedicineBody("Hacked", null, 1))))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete(API + "/medicines/" + medicine.getId()).header("Authorization", strangerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get(API + "/medicines/" + medicine.getId() + "/passport").header("Authorization", strangerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get(API + "/households/" + household.getId() + "/inventory").header("Authorization", strangerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get(API + "/households/" + household.getId()).header("Authorization", strangerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get(API + "/analytics/dashboard").param("householdId", household.getId())
                        .header("Authorization", strangerToken))
                .andExpect(status().isForbidden());

        // Stranger cannot add a medicine into someone else's household
        Map<String, Object> body = createMedicineBody("Injected", null, 1);
        body.put("householdId", household.getId());
        mockMvc.perform(post(API + "/medicines").header("Authorization", strangerToken)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)))
                .andExpect(status().isForbidden());

        // Medicine is untouched and anonymous access is rejected
        assertThat(medicineRepository.findById(medicine.getId()).orElseThrow().getName()).isEqualTo("Dolo 650");
        mockMvc.perform(get(API + "/medicines")).andExpect(status().isUnauthorized());
    }

    @Test
    void scenario1b_viewOnlyFamilyMemberCannotChangeMedicines() throws Exception {
        User admin = createUser("Family Admin", "famadmin@test.in", "9000000003", Role.CONSUMER);
        User viewer = createUser("Viewer", "viewer@test.in", "9000000004", Role.CONSUMER);
        Household household = createHousehold(admin, "Family");
        addMember(household, viewer, HouseholdRole.VIEWER);
        Medicine medicine = saveMedicine(household, "Crocin", LocalDate.now().plusDays(50), 4, MedicineCategory.ANALGESIC);

        String viewerToken = login(viewer.getEmail());
        mockMvc.perform(get(API + "/medicines/" + medicine.getId()).header("Authorization", viewerToken))
                .andExpect(status().isOk());
        mockMvc.perform(post(API + "/medicines").header("Authorization", viewerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(createMedicineBody("New Med", null, 1))))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete(API + "/medicines/" + medicine.getId()).header("Authorization", viewerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void scenario2_consumerCannotAccessPharmacyOrAdminEndpoints() throws Exception {
        User consumer = createUser("Consumer", "consumer@test.in", "9000000005", Role.CONSUMER);
        Household household = createHousehold(consumer, "Consumer Family");
        User ops = createUser("Ops Admin", "ops@test.in", "9000000006", Role.OPERATIONS_ADMIN);
        User pharmacyPartner = createUser("Pharmacy Partner", "partner@test.in", "9000000007", Role.PHARMACY_PARTNER);
        String token = login(consumer.getEmail());

        mockMvc.perform(get(API + "/admin/dashboard").header("Authorization", token)).andExpect(status().isForbidden());
        mockMvc.perform(get(API + "/admin/users").header("Authorization", token)).andExpect(status().isForbidden());
        mockMvc.perform(get(API + "/admin/partners").header("Authorization", token)).andExpect(status().isForbidden());
        mockMvc.perform(get(API + "/admin/collections").header("Authorization", token)).andExpect(status().isForbidden());
        mockMvc.perform(get(API + "/admin/orders").header("Authorization", token)).andExpect(status().isForbidden());
        mockMvc.perform(get(API + "/admin/audit-logs").header("Authorization", token)).andExpect(status().isForbidden());
        mockMvc.perform(get(API + "/admin/compliance").header("Authorization", token)).andExpect(status().isForbidden());
        mockMvc.perform(post(API + "/admin/partners/some-id/verify").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("type", "PHARMACY", "decision", "APPROVE"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(put(API + "/admin/compliance").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("collectionEnabled", false, "collectionEnabledStates", List.of(),
                                "pharmacyOrdersEnabled", true, "rewardsEnabled", true, "ocrEnabled", true,
                                "prescriptionEnforcementEnabled", true))))
                .andExpect(status().isForbidden());
        // Pharmacy partner endpoints
        mockMvc.perform(post(API + "/pharmacies/me/products").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("name", "X", "price", 10, "stock", 1))))
                .andExpect(status().isForbidden());
        mockMvc.perform(post(API + "/pharmacies/apply").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("name", "Fake Pharmacy", "licenceNumber", "LIC-FAKE-1",
                                "licenceType", "Retail Sale Licence", "licenceExpiry", LocalDate.now().plusYears(1).toString(),
                                "addressLine", "1 Road", "city", "Bengaluru", "state", "KARNATAKA", "pincode", "560001",
                                "phone", "9845012345", "ownerName", "Fake Owner"))))
                .andExpect(status().isForbidden());
        // Delivery endpoints
        mockMvc.perform(get(API + "/delivery/assignments").header("Authorization", token)).andExpect(status().isForbidden());
        // Expiry reminder job trigger is admin only
        mockMvc.perform(post(API + "/expiry/run-reminders").header("Authorization", token)).andExpect(status().isForbidden());

        // An operations admin can read the dashboard but only a super admin can change compliance gates
        String opsToken = login(ops.getEmail());
        mockMvc.perform(get(API + "/admin/dashboard").header("Authorization", opsToken)).andExpect(status().isOk());
        mockMvc.perform(put(API + "/admin/compliance").header("Authorization", opsToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("collectionEnabled", false, "collectionEnabledStates", List.of(),
                                "pharmacyOrdersEnabled", true, "rewardsEnabled", true, "ocrEnabled", true,
                                "prescriptionEnforcementEnabled", true))))
                .andExpect(status().isForbidden());

        // A pharmacy partner without a pharmacy profile cannot act in the marketplace
        String partnerToken = login(pharmacyPartner.getEmail());
        mockMvc.perform(post(API + "/pharmacies/me/products").header("Authorization", partnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("name", "X", "price", 10, "stock", 1))))
                .andExpect(status().isForbidden());
        assertThat(household.getId()).isNotBlank();
    }

    @Test
    void registrationAlwaysCreatesAConsumerAccountEvenIfRolesAreSupplied() throws Exception {
        String body = json.writeValueAsString(Map.of(
                "fullName", "Escalation Attempt", "email", "escalate@test.in", "phone", "9000000008",
                "password", "Secret123", "roles", List.of("SUPER_ADMIN")));
        MvcResult result = mockMvc.perform(post(API + "/auth/register")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode node = json.readTree(result.getResponse().getContentAsString());
        assertThat(node.get("user").get("roles")).hasSize(1);
        assertThat(node.get("user").get("roles").get(0).asText()).isEqualTo("CONSUMER");
        String token = "Bearer " + node.get("accessToken").asText();
        mockMvc.perform(get(API + "/admin/dashboard").header("Authorization", token)).andExpect(status().isForbidden());
        User created = userRepository.findByEmailIgnoreCase("escalate@test.in").orElseThrow();
        assertThat(created.getRoles()).containsExactly(Role.CONSUMER);
    }

    @Test
    void scenario10_prescriptionFilesCannotBeAccessedPubliclyOrByUnauthorisedUsers() throws Exception {
        Pharmacy pharmacy = createPharmacy("Test Pharmacy", "LIC-0001", PartnerVerificationStatus.VERIFIED);
        Pharmacy otherPharmacy = createPharmacy("Other Pharmacy", "LIC-0002", PartnerVerificationStatus.VERIFIED);
        PharmacyProduct rxProduct = createProduct(pharmacy, "RxOnly 500", true, 100, 10);

        User consumer = createUser("Patient", "patient@test.in", "9000000010", Role.CONSUMER);
        User stranger = createUser("Stranger", "stranger2@test.in", "9000000011", Role.CONSUMER);
        User pharmacist = createUser("Dr. Pharmacist", "pharmacist@test.in", "9000000012", Role.PHARMACIST);
        pharmacist.setPharmacyId(pharmacy.getId());
        userRepository.save(pharmacist);
        User otherPharmacist = createUser("Dr. Other", "otherpharmacist@test.in", "9000000013", Role.PHARMACIST);
        otherPharmacist.setPharmacyId(otherPharmacy.getId());
        userRepository.save(otherPharmacist);

        String patientToken = login(consumer.getEmail());
        String pharmacistToken = login(pharmacist.getEmail());
        String strangerToken = login(stranger.getEmail());

        // Create a prescription-required order
        MvcResult orderResult = mockMvc.perform(post(API + "/orders").header("Authorization", patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("pharmacyId", pharmacy.getId(),
                                "items", List.of(Map.of("productId", rxProduct.getId(), "quantity", 1)),
                                "deliveryAddress", address(), "deliveryOption", "STANDARD"))))
                .andExpect(status().isCreated())
                .andReturn();
        String orderId = json.readTree(orderResult.getResponse().getContentAsString()).get("id").asText();

        MockMultipartFile file = new MockMultipartFile("file", "prescription.pdf", "application/pdf",
                "%PDF-1.4 private prescription".getBytes(StandardCharsets.UTF_8));
        MvcResult uploadResult = mockMvc.perform(multipart(API + "/prescriptions").file(file)
                        .param("orderId", orderId).header("Authorization", patientToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("UPLOADED"))
                .andReturn();
        String raw = uploadResult.getResponse().getContentAsString();
        String prescriptionId = json.readTree(raw).get("id").asText();
        // Metadata response never leaks a storage key, path or public URL
        assertThat(raw).doesNotContain("storageKey").doesNotContain("storagePath").doesNotContain("url");

        // Anonymous access is rejected
        mockMvc.perform(get(API + "/prescriptions/" + prescriptionId)).andExpect(status().isUnauthorized());
        mockMvc.perform(get(API + "/prescriptions/" + prescriptionId + "/file")).andExpect(status().isUnauthorized());

        // Another consumer and a pharmacist from another pharmacy cannot read or review it
        mockMvc.perform(get(API + "/prescriptions/" + prescriptionId).header("Authorization", strangerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get(API + "/prescriptions/" + prescriptionId + "/file").header("Authorization", strangerToken))
                .andExpect(status().isForbidden());
        String otherPharmacistToken = login(otherPharmacist.getEmail());
        mockMvc.perform(get(API + "/prescriptions/" + prescriptionId + "/file").header("Authorization", otherPharmacistToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post(API + "/prescriptions/" + prescriptionId + "/review").header("Authorization", otherPharmacistToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("decision", "APPROVED"))))
                .andExpect(status().isForbidden());

        // The patient can stream their own file privately (no-store, private cache)
        MvcResult ownFile = mockMvc.perform(get(API + "/prescriptions/" + prescriptionId + "/file")
                        .header("Authorization", patientToken))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("private")))
                .andReturn();
        assertThat(ownFile.getResponse().getContentAsByteArray())
                .isEqualTo("%PDF-1.4 private prescription".getBytes(StandardCharsets.UTF_8));

        // The pharmacy's own pharmacist can read and review it
        mockMvc.perform(get(API + "/prescriptions/" + prescriptionId + "/file").header("Authorization", pharmacistToken))
                .andExpect(status().isOk());
        mockMvc.perform(post(API + "/prescriptions/" + prescriptionId + "/review").header("Authorization", pharmacistToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("decision", "APPROVED", "notes", "Valid"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));
    }
}
