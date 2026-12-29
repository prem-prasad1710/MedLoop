package com.medloop.support;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.medloop.collection.CollectionEventRepository;
import com.medloop.collection.CollectionPartner;
import com.medloop.collection.CollectionPartnerRepository;
import com.medloop.collection.CollectionRequestRepository;
import com.medloop.config.AppProperties;
import com.medloop.delivery.DeliveryPartner;
import com.medloop.delivery.DeliveryPartnerRepository;
import com.medloop.disposal.DisposalRecordRepository;
import com.medloop.households.Household;
import com.medloop.households.HouseholdMember;
import com.medloop.households.HouseholdMemberRepository;
import com.medloop.households.HouseholdRepository;
import com.medloop.households.HouseholdRole;
import com.medloop.medicines.Medicine;
import com.medloop.medicines.MedicineCategory;
import com.medloop.medicines.MedicineRepository;
import com.medloop.notifications.NotificationRepository;
import com.medloop.orders.OrderRepository;
import com.medloop.payments.PaymentEventRepository;
import com.medloop.payments.PaymentRepository;
import com.medloop.pharmacies.PartnerVerificationStatus;
import com.medloop.pharmacies.Pharmacy;
import com.medloop.pharmacies.PharmacyProduct;
import com.medloop.pharmacies.PharmacyProductRepository;
import com.medloop.pharmacies.PharmacyRepository;
import com.medloop.rewards.RewardLedgerRepository;
import com.medloop.users.Role;
import com.medloop.users.User;
import com.medloop.users.UserRepository;
import org.bson.Document;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Shared integration-test harness: real Spring context, real security filters, real MongoDB (medloop_test). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public abstract class IntegrationTestBase {

    protected static final String PASSWORD = "Test@1234";
    protected static final String API = "/api/v1";

    @Autowired protected MockMvc mockMvc;
    @Autowired protected ObjectMapper json;
    @Autowired protected MongoTemplate mongoTemplate;
    @Autowired protected PasswordEncoder passwordEncoder;
    @Autowired protected AppProperties properties;
    @Autowired protected UserRepository userRepository;
    @Autowired protected HouseholdRepository householdRepository;
    @Autowired protected HouseholdMemberRepository memberRepository;
    @Autowired protected MedicineRepository medicineRepository;
    @Autowired protected PharmacyRepository pharmacyRepository;
    @Autowired protected PharmacyProductRepository productRepository;
    @Autowired protected CollectionPartnerRepository collectionPartnerRepository;
    @Autowired protected DeliveryPartnerRepository deliveryPartnerRepository;
    @Autowired protected OrderRepository orderRepository;
    @Autowired protected PaymentRepository paymentRepository;
    @Autowired protected PaymentEventRepository paymentEventRepository;
    @Autowired protected RewardLedgerRepository ledgerRepository;
    @Autowired protected DisposalRecordRepository disposalRecordRepository;
    @Autowired protected CollectionRequestRepository collectionRequestRepository;
    @Autowired protected CollectionEventRepository collectionEventRepository;
    @Autowired protected NotificationRepository notificationRepository;

    @BeforeEach
    void resetDatabase() {
        for (String name : mongoTemplate.getCollectionNames()) {
            // Baseline reference data seeded at startup is kept: disposal rules, knowledge articles, compliance config.
            if (name.equals("disposalRules") || name.equals("knowledgeArticles") || name.equals("complianceConfig")) {
                continue;
            }
            mongoTemplate.getCollection(name).deleteMany(new Document());
        }
    }

    // ------------------------------------------------------------ fixture builders

    protected User createUser(String fullName, String email, String phone, Role... roles) {
        User u = new User();
        u.setFullName(fullName);
        u.setEmail(email.toLowerCase());
        u.setPhone(phone);
        u.setPasswordHash(passwordEncoder.encode(PASSWORD));
        u.setRoles(new HashSet<>(Set.of(roles)));
        u.setPhoneVerified(true);
        return userRepository.save(u);
    }

    protected Household createHousehold(User owner, String name) {
        Household h = new Household();
        h.setName(name);
        h.setOwnerId(owner.getId());
        h = householdRepository.save(h);
        addMember(h, owner, HouseholdRole.ADMIN);
        return h;
    }

    protected HouseholdMember addMember(Household household, User user, HouseholdRole role) {
        HouseholdMember m = new HouseholdMember();
        m.setHouseholdId(household.getId());
        m.setUserId(user.getId());
        m.setEmail(user.getEmail());
        m.setName(user.getFullName());
        m.setRole(role);
        m.setStatus(HouseholdMember.Status.ACTIVE);
        m.setJoinedAt(Instant.now());
        return memberRepository.save(m);
    }

    protected Medicine saveMedicine(Household household, String name, LocalDate expiry, int quantity,
                                    MedicineCategory category) {
        Medicine m = new Medicine();
        m.setHouseholdId(household.getId());
        m.setName(name);
        m.setExpiryDate(expiry);
        m.setQuantity(quantity);
        m.setUnit("tablets");
        m.setCategory(category);
        m.setCreatedBy(household.getOwnerId());
        return medicineRepository.save(m);
    }

    protected Pharmacy createPharmacy(String name, String licenceNumber, PartnerVerificationStatus status) {
        Pharmacy p = new Pharmacy();
        p.setName(name);
        p.setLicenceNumber(licenceNumber);
        p.setLicenceType("Retail Sale Licence (Form 20B/21B)");
        p.setLicenceExpiry(LocalDate.now().plusYears(1));
        p.setVerificationStatus(status);
        p.setLicenceVerified(status == PartnerVerificationStatus.VERIFIED);
        p.setAddressLine("1 Test Road");
        p.setCity("Bengaluru");
        p.setState("KARNATAKA");
        p.setPincode("560001");
        p.setLat(12.97);
        p.setLng(77.59);
        p.setPhone("9845012345");
        p.setOwnerName("Test Owner");
        p.setDeliveryAvailable(true);
        p.setDeliveryFee(35);
        p.setMinOrderValue(0);
        return pharmacyRepository.save(p);
    }

    protected PharmacyProduct createProduct(Pharmacy pharmacy, String name, boolean prescriptionRequired,
                                            double price, int stock) {
        PharmacyProduct p = new PharmacyProduct();
        p.setPharmacyId(pharmacy.getId());
        p.setName(name);
        p.setStrength("500 mg");
        p.setDosageForm("TABLET");
        p.setCategory(MedicineCategory.OTHER);
        p.setPrescriptionRequired(prescriptionRequired);
        p.setPrice(price);
        p.setMrp(price);
        p.setStock(stock);
        p.setActive(true);
        return productRepository.save(p);
    }

    protected CollectionPartner createVerifiedCollectionPartner(String name, String... states) {
        CollectionPartner p = new CollectionPartner();
        p.setName(name);
        p.setPhone("9845012399");
        p.setStates(new ArrayList<>(List.of(states)));
        p.setAuthorisedUntil(LocalDate.now().plusMonths(6));
        p.setVerificationStatus(PartnerVerificationStatus.VERIFIED);
        return collectionPartnerRepository.save(p);
    }

    protected DeliveryPartner createVerifiedDeliveryPartner(String name) {
        DeliveryPartner p = new DeliveryPartner();
        p.setName(name);
        p.setPhone("9845012398");
        p.setServiceStates(new ArrayList<>(List.of("KARNATAKA")));
        p.setVerificationStatus(PartnerVerificationStatus.VERIFIED);
        return deliveryPartnerRepository.save(p);
    }

    // ------------------------------------------------------------ HTTP helpers

    protected String login(String email) throws Exception {
        MvcResult result = mockMvc.perform(post(API + "/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "password", PASSWORD))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode node = json.readTree(result.getResponse().getContentAsString());
        return "Bearer " + node.get("accessToken").asText();
    }

    protected Map<String, String> address() {
        return Map.of("fullName", "Test User", "phone", "9876543210", "line1", "1 Test Street",
                "city", "Bengaluru", "state", "KARNATAKA", "pincode", "560001");
    }

    protected Map<String, String> pickupAddress() {
        return Map.of("line1", "1 Test Street", "city", "Bengaluru", "state", "KARNATAKA", "pincode", "560001");
    }

    protected Map<String, Object> createMedicineBody(String name, String expiryDate, int quantity) {
        Map<String, Object> body = new java.util.LinkedHashMap<>();
        body.put("name", name);
        body.put("quantity", quantity);
        body.put("unit", "tablets");
        body.put("category", "ANALGESIC");
        if (expiryDate != null) body.put("expiryDate", expiryDate);
        return body;
    }
}
