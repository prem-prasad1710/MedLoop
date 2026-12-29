package com.medloop.demo;

import com.medloop.collection.CollectionEvent;
import com.medloop.collection.CollectionEventRepository;
import com.medloop.collection.CollectionEventType;
import com.medloop.collection.CollectionItem;
import com.medloop.collection.CollectionPartner;
import com.medloop.collection.CollectionPartnerRepository;
import com.medloop.collection.CollectionRequest;
import com.medloop.collection.CollectionRequestRepository;
import com.medloop.collection.CollectionStatus;
import com.medloop.collection.PickupAddress;
import com.medloop.config.AppProperties;
import com.medloop.delivery.DeliveryAssignment;
import com.medloop.delivery.DeliveryAssignmentRepository;
import com.medloop.delivery.DeliveryAssignmentStatus;
import com.medloop.delivery.DeliveryPartner;
import com.medloop.delivery.DeliveryPartnerRepository;
import com.medloop.disposal.DisposalMethod;
import com.medloop.disposal.DisposalOutcome;
import com.medloop.disposal.DisposalRecord;
import com.medloop.disposal.DisposalRecordRepository;
import com.medloop.expiry.ReminderService;
import com.medloop.households.Household;
import com.medloop.households.HouseholdMember;
import com.medloop.households.HouseholdMemberRepository;
import com.medloop.households.HouseholdRepository;
import com.medloop.households.HouseholdRole;
import com.medloop.medicines.Medicine;
import com.medloop.medicines.MedicineCategory;
import com.medloop.medicines.MedicineCondition;
import com.medloop.medicines.MedicineEvent;
import com.medloop.medicines.MedicineEventRepository;
import com.medloop.medicines.MedicineEventType;
import com.medloop.medicines.MedicineRepository;
import com.medloop.orders.Order;
import com.medloop.orders.OrderDeliveryInfo;
import com.medloop.orders.OrderItem;
import com.medloop.orders.OrderPaymentInfo;
import com.medloop.orders.OrderRepository;
import com.medloop.orders.OrderStatus;
import com.medloop.orders.OrderTimelineEntry;
import com.medloop.orders.ShippingAddress;
import com.medloop.payments.Payment;
import com.medloop.payments.PaymentRepository;
import com.medloop.payments.PaymentStatus;
import com.medloop.pharmacies.PartnerVerificationStatus;
import com.medloop.pharmacies.Pharmacy;
import com.medloop.pharmacies.PharmacyProduct;
import com.medloop.pharmacies.PharmacyProductRepository;
import com.medloop.pharmacies.PharmacyRepository;
import com.medloop.rewards.RewardCatalogueItem;
import com.medloop.rewards.RewardCatalogueRepository;
import com.medloop.rewards.RewardEnums;
import com.medloop.rewards.RewardsService;
import com.medloop.users.NotificationPreferences;
import com.medloop.users.Role;
import com.medloop.users.User;
import com.medloop.users.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Seeds clearly labelled demo data when medloop.demo-mode=true.
 * Every seeded partner, pharmacy and record carries demo=true and is named "(Demo)".
 * Nothing here represents a real pharmacy, licensed partner or disposal facility.
 */
@Component
@org.springframework.core.annotation.Order(2)
public class DemoDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

    private final AppProperties properties;
    private final PasswordEncoder passwordEncoder;
    private final UserRepository userRepository;
    private final HouseholdRepository householdRepository;
    private final HouseholdMemberRepository memberRepository;
    private final MedicineRepository medicineRepository;
    private final MedicineEventRepository medicineEventRepository;
    private final PharmacyRepository pharmacyRepository;
    private final PharmacyProductRepository productRepository;
    private final CollectionPartnerRepository collectionPartnerRepository;
    private final DeliveryPartnerRepository deliveryPartnerRepository;
    private final DeliveryAssignmentRepository assignmentRepository;
    private final DisposalRecordRepository disposalRecordRepository;
    private final CollectionRequestRepository collectionRequestRepository;
    private final CollectionEventRepository collectionEventRepository;
    private final RewardCatalogueRepository rewardCatalogueRepository;
    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final RewardsService rewardsService;
    private final ReminderService reminderService;

    public DemoDataSeeder(AppProperties properties, PasswordEncoder passwordEncoder, UserRepository userRepository,
                          HouseholdRepository householdRepository, HouseholdMemberRepository memberRepository,
                          MedicineRepository medicineRepository, MedicineEventRepository medicineEventRepository,
                          PharmacyRepository pharmacyRepository, PharmacyProductRepository productRepository,
                          CollectionPartnerRepository collectionPartnerRepository,
                          DeliveryPartnerRepository deliveryPartnerRepository,
                          DeliveryAssignmentRepository assignmentRepository,
                          DisposalRecordRepository disposalRecordRepository,
                          CollectionRequestRepository collectionRequestRepository,
                          CollectionEventRepository collectionEventRepository,
                          RewardCatalogueRepository rewardCatalogueRepository, OrderRepository orderRepository,
                          PaymentRepository paymentRepository, RewardsService rewardsService,
                          ReminderService reminderService) {
        this.properties = properties;
        this.passwordEncoder = passwordEncoder;
        this.userRepository = userRepository;
        this.householdRepository = householdRepository;
        this.memberRepository = memberRepository;
        this.medicineRepository = medicineRepository;
        this.medicineEventRepository = medicineEventRepository;
        this.pharmacyRepository = pharmacyRepository;
        this.productRepository = productRepository;
        this.collectionPartnerRepository = collectionPartnerRepository;
        this.deliveryPartnerRepository = deliveryPartnerRepository;
        this.assignmentRepository = assignmentRepository;
        this.disposalRecordRepository = disposalRecordRepository;
        this.collectionRequestRepository = collectionRequestRepository;
        this.collectionEventRepository = collectionEventRepository;
        this.rewardCatalogueRepository = rewardCatalogueRepository;
        this.orderRepository = orderRepository;
        this.paymentRepository = paymentRepository;
        this.rewardsService = rewardsService;
        this.reminderService = reminderService;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!properties.isDemoMode() || userRepository.existsByEmailIgnoreCase("demo@medloop.in")) {
            return;
        }
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Kolkata"));
        Instant now = Instant.now();
        log.info("Seeding MedLoop demo data (all records labelled demo=true)…");

        // ---------------- users
        User demo = user("Aarav Sharma", "demo@medloop.in", "9845012345", "Demo@1234", Set.of(Role.CONSUMER));
        User priya = user("Priya Sharma", "priya@medloop.in", "9845012346", "Demo@1234", Set.of(Role.CONSUMER));
        User pharmacyUser = user("Dr. Meera Nair", "pharmacy@medloop.in", "9845012347", "Demo@1234",
                Set.of(Role.PHARMACY_PARTNER, Role.PHARMACIST));
        User collector = user("Ravi Kumar", "collector@medloop.in", "9845012348", "Demo@1234", Set.of(Role.COLLECTION_PARTNER));
        User delivery = user("Suresh Yadav", "delivery@medloop.in", "9845012349", "Demo@1234", Set.of(Role.DELIVERY_PARTNER));
        User admin = user("Ananya Iyer", "admin@medloop.in", "9845012350", "Admin@1234",
                Set.of(Role.OPERATIONS_ADMIN, Role.SUPER_ADMIN));
        User pendingOwner = user("Vikram Rao", "pending@medloop.in", "9845012351", "Demo@1234", Set.of(Role.PHARMACY_PARTNER));

        // ---------------- household
        Household household = new Household();
        household.setName("Sharma Family");
        household.setOwnerId(demo.getId());
        household.setDemo(true);
        household.setCreatedAt(now.minus(40, ChronoUnit.DAYS));
        household = householdRepository.save(household);
        member(household, demo, HouseholdRole.ADMIN);
        member(household, priya, HouseholdRole.MEMBER);

        // ---------------- medicines
        Medicine dolo = medicine(household, "Dolo 650 Tablet", "Dolo", "Micro Labs Ltd", "650 mg", "TABLET",
                "DLO26A041", today.minusDays(270), today.plusDays(240), 8, "tablets", MedicineCategory.ANALGESIC, false,
                demo.getId(), true);
        medicine(household, "Azithral 500 Tablet", "Azithral", "Alembic Pharmaceuticals Ltd", "500 mg", "TABLET",
                "AZB26F072", today.minusDays(200), today.plusDays(20), 3, "tablets", MedicineCategory.ANTIBIOTIC, true,
                priya.getId(), true);
        Medicine crocin = medicine(household, "Crocin Advance 500", "Crocin", "GSK Consumer Healthcare", "500 mg", "TABLET",
                "CRN26B118", today.minusDays(400), today.plusDays(12), 10, "tablets", MedicineCategory.ANALGESIC, false,
                demo.getId(), true);
        Medicine shelcal = medicine(household, "Shelcal 500", "Shelcal", "Torrent Pharmaceuticals", "500 mg", "TABLET",
                "SHL25J930", today.minusDays(600), today.minusDays(45), 15, "tablets", MedicineCategory.VITAMIN_SUPPLEMENT,
                false, demo.getId(), true);
        Medicine combiflam = medicine(household, "Combiflam", "Combiflam", "Sanofi India", "400 mg + 325 mg", "TABLET",
                "CMB25K214", today.minusDays(650), today.minusDays(200), 6, "tablets", MedicineCategory.ANALGESIC, false,
                demo.getId(), true);
        medicine(household, "Aciloc 150", "Aciloc", "Cadila Pharmaceuticals", "150 mg", "TABLET",
                "ACL26C020", today.minusDays(120), today.plusDays(400), 20, "tablets", MedicineCategory.ANTACID, false,
                demo.getId(), true);
        medicine(household, "Cetirizine 10 mg", "Cetzine", "Dr. Reddy's Laboratories", "10 mg", "TABLET",
                null, null, null, 5, "tablets", MedicineCategory.ANTIHISTAMINE, false, priya.getId(), false);
        medicine(household, "Telma 40", "Telma", "Glenmark Pharmaceuticals", "40 mg", "TABLET",
                "TLM26D555", today.minusDays(150), today.plusDays(300), 30, "tablets", MedicineCategory.CARDIOVASCULAR, true,
                demo.getId(), true);
        medicine(household, "Moxikind-CV 625", "Moxikind-CV", "Mankind Pharma", "625 mg", "TABLET",
                "MXK25L771", today.minusDays(500), today.minusDays(3), 4, "tablets", MedicineCategory.ANTIBIOTIC, true,
                demo.getId(), true);
        medicine(household, "Tramadol 50 mg", "Tramadol", "Sun Pharma", "50 mg", "TABLET",
                "TRM26E012", today.minusDays(90), today.plusDays(90), 5, "tablets", MedicineCategory.CONTROLLED, true,
                demo.getId(), true);

        // ---------------- pharmacies
        Pharmacy ph1 = pharmacy("MedLoop Demo Pharmacy — Indiranagar", pharmacyUser.getId(), "KA-DEMO-20B-000123",
                "Retail Sale Licence (Form 20B/21B) — DEMO", today.plusDays(520),
                "100 Feet Road, Indiranagar", "Bengaluru", "KARNATAKA", "560038", 12.9719, 77.6412,
                "9845012347", "pharmacy@medloop.in", "Dr. Meera Nair", "Mon–Sat · 9:00 am – 9:30 pm", true, 35, 99,
                PartnerVerificationStatus.VERIFIED, true);
        pharmacyUser.setPharmacyId(ph1.getId());
        userRepository.save(pharmacyUser);

        product(ph1, "Dolo 650 Tablet", "Dolo", "Micro Labs Ltd", "650 mg", "TABLET", MedicineCategory.ANALGESIC,
                false, 31.50, 32.00, 120);
        product(ph1, "Azithral 500 Tablet", "Azithral", "Alembic Pharmaceuticals Ltd", "500 mg", "TABLET",
                MedicineCategory.ANTIBIOTIC, true, 118.00, 125.00, 40);
        product(ph1, "Shelcal 500", "Shelcal", "Torrent Pharmaceuticals", "500 mg", "TABLET",
                MedicineCategory.VITAMIN_SUPPLEMENT, false, 112.00, 120.00, 60);
        product(ph1, "Aciloc 150", "Aciloc", "Cadila Pharmaceuticals", "150 mg", "TABLET", MedicineCategory.ANTACID,
                false, 28.00, 30.00, 80);
        product(ph1, "Cetirizine 10 mg", "Cetzine", "Dr. Reddy's Laboratories", "10 mg", "TABLET",
                MedicineCategory.ANTIHISTAMINE, false, 22.00, 25.00, 90);
        product(ph1, "Combiflam", "Combiflam", "Sanofi India", "400 mg + 325 mg", "TABLET", MedicineCategory.ANALGESIC,
                false, 38.00, 40.00, 70);
        product(ph1, "Telma 40", "Telma", "Glenmark Pharmaceuticals", "40 mg", "TABLET", MedicineCategory.CARDIOVASCULAR,
                true, 156.00, 165.00, 35);
        product(ph1, "Crocin Advance 500", "Crocin", "GSK Consumer Healthcare", "500 mg", "TABLET",
                MedicineCategory.ANALGESIC, false, 25.00, 28.00, 110);

        Pharmacy ph2 = pharmacy("Sunrise Demo Pharmacy — Koramangala", null, "KA-DEMO-20B-000456",
                "Retail Sale Licence (Form 20B/21B) — DEMO", today.plusDays(410),
                "80 Feet Road, Koramangala 4th Block", "Bengaluru", "KARNATAKA", "560034", 12.9352, 77.6245,
                "9845012360", "sunrise-demo@medloop.in", "Demo Pharmacist", "Mon–Sun · 8:00 am – 10:00 pm", true, 25, 149,
                PartnerVerificationStatus.VERIFIED, true);
        product(ph2, "Dolo 650 Tablet", "Dolo", "Micro Labs Ltd", "650 mg", "TABLET", MedicineCategory.ANALGESIC,
                false, 30.20, 32.00, 75);
        product(ph2, "Cetirizine 10 mg", "Cetzine", "Dr. Reddy's Laboratories", "10 mg", "TABLET",
                MedicineCategory.ANTIHISTAMINE, false, 20.50, 25.00, 60);
        product(ph2, "Crocin Advance 500", "Crocin", "GSK Consumer Healthcare", "500 mg", "TABLET",
                MedicineCategory.ANALGESIC, false, 24.00, 28.00, 90);
        product(ph2, "Aciloc 150", "Aciloc", "Cadila Pharmaceuticals", "150 mg", "TABLET", MedicineCategory.ANTACID,
                false, 27.50, 30.00, 55);
        product(ph2, "Telma 40", "Telma", "Glenmark Pharmaceuticals", "40 mg", "TABLET", MedicineCategory.CARDIOVASCULAR,
                true, 149.00, 165.00, 20);
        product(ph2, "Azithral 500 Tablet", "Azithral", "Alembic Pharmaceuticals Ltd", "500 mg", "TABLET",
                MedicineCategory.ANTIBIOTIC, true, 121.00, 125.00, 25);

        // Pending (unverified) pharmacy — must never appear in the public marketplace.
        Pharmacy ph3 = pharmacy("Unverified Demo Pharmacy — Jayanagar", pendingOwner.getId(), "KA-DEMO-20B-000789",
                "Retail Sale Licence (Form 20B/21B) — DEMO", today.plusDays(300),
                "11th Main Road, Jayanagar 4th Block", "Bengaluru", "KARNATAKA", "560011", 12.9250, 77.5938,
                "9845012351", "pending@medloop.in", "Vikram Rao", "Mon–Sat · 10:00 am – 8:00 pm", false, 0, 0,
                PartnerVerificationStatus.PENDING, true);
        pendingOwner.setPharmacyId(ph3.getId());
        userRepository.save(pendingOwner);
        product(ph3, "Dolo 650 Tablet", "Dolo", "Micro Labs Ltd", "650 mg", "TABLET", MedicineCategory.ANALGESIC,
                false, 29.00, 32.00, 50);

        // ---------------- collection + delivery partners
        CollectionPartner cp = new CollectionPartner();
        cp.setName("GreenLoop Demo Collection Partner");
        cp.setContactName("Ravi Kumar");
        cp.setPhone("9845012348");
        cp.setEmail("collector@medloop.in");
        cp.setStates(new ArrayList<>(List.of("KARNATAKA")));
        cp.setAuthorisedUntil(today.plusDays(180));
        cp.setVerificationStatus(PartnerVerificationStatus.VERIFIED);
        cp.setNotes("Demo partner for local development only — not a real authorised collection operator.");
        cp.setDemo(true);
        cp = collectionPartnerRepository.save(cp);
        collector.setCollectionPartnerId(cp.getId());
        userRepository.save(collector);

        CollectionPartner cpPending = new CollectionPartner();
        cpPending.setName("Metro Waste Demo Collection Partner");
        cpPending.setContactName("Demo Contact");
        cpPending.setPhone("9845012361");
        cpPending.setEmail("metro-demo@medloop.in");
        cpPending.setStates(new ArrayList<>(List.of("KARNATAKA")));
        cpPending.setVerificationStatus(PartnerVerificationStatus.PENDING);
        cpPending.setNotes("Pending demo application — shown so partner verification can be reviewed.");
        cpPending.setDemo(true);
        collectionPartnerRepository.save(cpPending);

        DeliveryPartner dp = new DeliveryPartner();
        dp.setName("QuickMeds Demo Delivery Partner");
        dp.setContactName("Suresh Yadav");
        dp.setPhone("9845012349");
        dp.setEmail("delivery@medloop.in");
        dp.setVehicleType("Scooter");
        dp.setServiceStates(new ArrayList<>(List.of("KARNATAKA")));
        dp.setVerificationStatus(PartnerVerificationStatus.VERIFIED);
        dp.setDemo(true);
        dp = deliveryPartnerRepository.save(dp);
        delivery.setDeliveryPartnerId(dp.getId());
        userRepository.save(delivery);

        // ---------------- rewards catalogue
        catalogue("₹50 Plant-a-Tree Contribution (Demo)", "We contribute to a sapling planted through a demo environmental partner.",
                "GreenRoots Demo Foundation", RewardEnums.CatalogueCategory.ENVIRONMENT, 250, 100);
        catalogue("Demo Wellness Partner Voucher", "Partner-approved non-medicine wellness benefit from a demo partner.",
                "Wellness Demo Collective", RewardEnums.CatalogueCategory.WELLNESS, 300, 50);
        catalogue("Delivery Fee Waiver (Demo)", "Waives the delivery fee on one future order from a demo pharmacy partner.",
                "MedLoop Demo Delivery", RewardEnums.CatalogueCategory.DELIVERY_FEE, 100, 200);
        catalogue("Reusable Medicine Storage Box (Demo)", "A simple organiser box to keep household medicines in one place.",
                "OrganiseRight Demo", RewardEnums.CatalogueCategory.PARTNER_DISCOUNT, 400, 25);

        // ---------------- seeded collection: an earlier request that reached a verified disposal outcome
        PickupAddress address = new PickupAddress("42, 2nd Cross, Indiranagar", "Near 100 Feet Road",
                "Bengaluru", "KARNATAKA", "560038");
        CollectionRequest verified = new CollectionRequest();
        verified.setHouseholdId(household.getId());
        verified.setRequestedBy(demo.getId());
        verified.setItems(new ArrayList<>(List.of(collectionItem(shelcal, 15, MedicineCondition.EXPIRED_SEALED))));
        verified.setPickupAddress(address);
        verified.setState("KARNATAKA");
        verified.setPartnerId(cp.getId());
        verified.setPartnerName(cp.getName());
        verified.setPartnerPhone(cp.getPhone());
        verified.setPartnerDemo(true);
        verified.setStatus(CollectionStatus.OUTCOME_VERIFIED);
        verified.setScheduledFor(today.minusDays(10));
        verified.setScheduledSlot("10:00 am – 1:00 pm");
        verified.setOutcome(new DisposalOutcome(DisposalMethod.INCINERATION,
                "Demo Authorised Common Bio-Medical Waste Facility", "DEMO-CERT-0001",
                "Demo verified disposal record — not a real certificate.", now.minus(7, ChronoUnit.DAYS), admin.getId()));
        verified.setCreatedAt(now.minus(14, ChronoUnit.DAYS));
        verified.setUpdatedAt(now.minus(7, ChronoUnit.DAYS));
        verified = collectionRequestRepository.save(verified);
        collectionEvent(verified.getId(), CollectionEventType.REQUEST_SUBMITTED, "Request submitted",
                "Your collection request has been recorded. This is not yet a confirmed handover.", now.minus(14, ChronoUnit.DAYS));
        collectionEvent(verified.getId(), CollectionEventType.ELIGIBILITY_REVIEWED, "Eligibility review passed",
                "All items meet the collection rules for Karnataka.", now.minus(14, ChronoUnit.DAYS).plusSeconds(20));
        collectionEvent(verified.getId(), CollectionEventType.PARTNER_ASSIGNED, "Authorised collection partner assigned",
                cp.getName() + " is authorised for Karnataka.", now.minus(13, ChronoUnit.DAYS));
        collectionEvent(verified.getId(), CollectionEventType.COLLECTION_SCHEDULED, "Collection scheduled",
                "Pickup on " + today.minusDays(10) + " (10:00 am – 1:00 pm)", now.minus(13, ChronoUnit.DAYS).plusSeconds(30));
        collectionEvent(verified.getId(), CollectionEventType.HANDOVER_VERIFIED, "Collected — handover confirmed",
                "Handover confirmed by " + cp.getName() + " via PROOF_NOTE — Demo handover", now.minus(11, ChronoUnit.DAYS));
        collectionEvent(verified.getId(), CollectionEventType.RECEIVED_AT_FACILITY, "Received by authorised facility",
                "Received at Demo Authorised Common Bio-Medical Waste Facility (demo).", now.minus(9, ChronoUnit.DAYS));
        collectionEvent(verified.getId(), CollectionEventType.OUTCOME_VERIFIED, "Final outcome verified",
                "Handling method: INCINERATION at Demo Authorised Common Bio-Medical Waste Facility (certificate DEMO-CERT-0001)",
                now.minus(7, ChronoUnit.DAYS));

        shelcal.setHandedOver(true);
        medicineRepository.save(shelcal);
        addMedicineEvent(shelcal, MedicineEventType.COLLECTION_REQUESTED, "Collection requested",
                "Included in collection request " + verified.getId() + " (15 tablets)", now.minus(14, ChronoUnit.DAYS));
        addMedicineEvent(shelcal, MedicineEventType.HANDOVER_VERIFIED, "Handover verified",
                "Handed over to " + cp.getName() + ". The medicine is now in the authorised collection pathway.", now.minus(11, ChronoUnit.DAYS));
        addMedicineEvent(shelcal, MedicineEventType.OUTCOME_RECORDED, "Final handling outcome recorded",
                "INCINERATION at Demo Authorised Common Bio-Medical Waste Facility. Verified by operations.", now.minus(7, ChronoUnit.DAYS));

        DisposalRecord disposalRecord = new DisposalRecord();
        disposalRecord.setCollectionId(verified.getId());
        disposalRecord.setHouseholdId(household.getId());
        disposalRecord.setMethod(DisposalMethod.INCINERATION);
        disposalRecord.setFacilityName("Demo Authorised Common Bio-Medical Waste Facility");
        disposalRecord.setCertificateRef("DEMO-CERT-0001");
        disposalRecord.setNotes("Demo verified disposal record — not a real certificate.");
        disposalRecord.setVerifiedBy(admin.getId());
        disposalRecord.setVerifiedAt(now.minus(7, ChronoUnit.DAYS));
        disposalRecordRepository.save(disposalRecord);
        rewardsService.award(demo.getId(), RewardEnums.Reason.COLLECTION_VERIFIED, RewardsService.POINTS_COLLECTION_VERIFIED,
                "collection:" + verified.getId(), "Verified safe collection and disposal of household medicines");

        // ---------------- seeded collection: an upcoming scheduled pickup
        CollectionRequest scheduled = new CollectionRequest();
        scheduled.setHouseholdId(household.getId());
        scheduled.setRequestedBy(demo.getId());
        scheduled.setItems(new ArrayList<>(List.of(
                collectionItem(crocin, 1, MedicineCondition.UNUSED_SEALED),
                collectionItem(combiflam, 6, MedicineCondition.EXPIRED_SEALED))));
        scheduled.setPickupAddress(address);
        scheduled.setState("KARNATAKA");
        scheduled.setPartnerId(cp.getId());
        scheduled.setPartnerName(cp.getName());
        scheduled.setPartnerPhone(cp.getPhone());
        scheduled.setPartnerDemo(true);
        scheduled.setStatus(CollectionStatus.SCHEDULED);
        scheduled.setScheduledFor(today.plusDays(2));
        scheduled.setScheduledSlot("10:00 am – 1:00 pm");
        scheduled.setNotes("Keep the items in a separate bag with the strips intact.");
        scheduled.setCreatedAt(now.minus(1, ChronoUnit.DAYS));
        scheduled.setUpdatedAt(now.minus(1, ChronoUnit.DAYS));
        scheduled = collectionRequestRepository.save(scheduled);
        collectionEvent(scheduled.getId(), CollectionEventType.REQUEST_SUBMITTED, "Request submitted",
                "Your collection request has been recorded. This is not yet a confirmed handover.", now.minus(1, ChronoUnit.DAYS));
        collectionEvent(scheduled.getId(), CollectionEventType.ELIGIBILITY_REVIEWED, "Eligibility review passed",
                "All items meet the collection rules for Karnataka.", now.minus(1, ChronoUnit.DAYS).plusSeconds(15));
        collectionEvent(scheduled.getId(), CollectionEventType.PARTNER_ASSIGNED, "Authorised collection partner assigned",
                cp.getName() + " is authorised for Karnataka.", now.minus(1, ChronoUnit.DAYS).plusSeconds(30));
        collectionEvent(scheduled.getId(), CollectionEventType.COLLECTION_SCHEDULED, "Collection scheduled",
                "Pickup on " + today.plusDays(2) + " (10:00 am – 1:00 pm)", now.minus(1, ChronoUnit.DAYS).plusSeconds(45));
        addMedicineEvent(crocin, MedicineEventType.COLLECTION_REQUESTED, "Collection requested",
                "Included in collection request " + scheduled.getId() + " (1 tablet)", now.minus(1, ChronoUnit.DAYS));
        addMedicineEvent(combiflam, MedicineEventType.COLLECTION_REQUESTED, "Collection requested",
                "Included in collection request " + scheduled.getId() + " (6 tablets)", now.minus(1, ChronoUnit.DAYS));

        // ---------------- seeded orders: one delivered, one out for dispatch
        DeliveryAssignment deliveredAssignment = seedOrder(demo, ph1, dp, "ML-DEMO01", OrderStatus.DELIVERED, admin, now.minus(5, ChronoUnit.DAYS),
                List.of(new Object[]{dolo, 2}, new Object[]{"Cetirizine 10 mg", 1}), true);
        if (deliveredAssignment != null) {
            deliveredAssignment.getTimeline().add(new DeliveryAssignment.TimelineEntry(DeliveryAssignmentStatus.OUT_FOR_DELIVERY.name(),
                    "Out for delivery", null, now.minus(5, ChronoUnit.DAYS).plus(2, ChronoUnit.HOURS)));
            deliveredAssignment.getTimeline().add(new DeliveryAssignment.TimelineEntry(DeliveryAssignmentStatus.DELIVERED.name(),
                    "Delivered — handover proof recorded", "Received by Aarav Sharma", now.minus(5, ChronoUnit.DAYS).plus(4, ChronoUnit.HOURS)));
            deliveredAssignment.setProof(new DeliveryAssignment.ProofOfHandover("Aarav Sharma", "Left at the door as requested.", now.minus(5, ChronoUnit.DAYS).plus(4, ChronoUnit.HOURS)));
            deliveredAssignment.setStatus(DeliveryAssignmentStatus.DELIVERED);
            assignmentRepository.save(deliveredAssignment);
        }
        seedOrder(demo, ph1, dp, "ML-DEMO02", OrderStatus.DISPATCHED, null, now.minus(8, ChronoUnit.HOURS),
                List.of(new Object[]{dolo, 2}, new Object[]{"Aciloc 150", 2}), false);

        // ---------------- expiry reminders for the demo household
        ReminderService.ReminderRun run = reminderService.runReminders();
        log.info("MedLoop demo data seeded: household={} medicines={} notificationsCreated={}",
                household.getName(), medicineRepository.countByHouseholdIdAndRecordStatus(household.getId(), Medicine.RecordStatus.ACTIVE), run.created());
    }

    private User user(String name, String email, String phone, String rawPassword, Set<Role> roles) {
        User u = new User();
        u.setFullName(name);
        u.setEmail(email);
        u.setPhone(phone);
        u.setPasswordHash(passwordEncoder.encode(rawPassword));
        u.setRoles(new HashSet<>(roles));
        u.setPhoneVerified(true);
        u.setNotificationPreferences(NotificationPreferences.defaults());
        u.setDemo(true);
        return userRepository.save(u);
    }

    private void member(Household household, User user, HouseholdRole role) {
        HouseholdMember m = new HouseholdMember();
        m.setHouseholdId(household.getId());
        m.setUserId(user.getId());
        m.setEmail(user.getEmail());
        m.setName(user.getFullName());
        m.setRole(role);
        m.setStatus(HouseholdMember.Status.ACTIVE);
        m.setJoinedAt(Instant.now().minus(30, ChronoUnit.DAYS));
        memberRepository.save(m);
    }

    private Medicine medicine(Household household, String name, String brand, String manufacturer, String strength,
                              String form, String batch, LocalDate mfg, LocalDate expiry, int qty, String unit,
                              MedicineCategory category, boolean rx, String assignedTo, boolean confirmed) {
        Medicine m = new Medicine();
        m.setHouseholdId(household.getId());
        m.setName(name);
        m.setBrand(brand);
        m.setManufacturer(manufacturer);
        m.setStrength(strength);
        m.setDosageForm(form);
        m.setBatchNumber(batch);
        m.setManufacturingDate(mfg);
        m.setExpiryDate(expiry);
        m.setQuantity(qty);
        m.setUnit(unit);
        m.setCategory(category);
        m.setPrescriptionRequired(rx);
        m.setAssignedMemberId(assignedTo);
        m.setDetailsConfirmed(confirmed);
        m.setDemo(true);
        m.setCreatedBy(household.getOwnerId());
        m.setCreatedAt(Instant.now().minus(30, ChronoUnit.DAYS));
        m = medicineRepository.save(m);
        addMedicineEvent(m, MedicineEventType.ADDED, "Added to cabinet", "Demo medicine record", Instant.now().minus(30, ChronoUnit.DAYS));
        if (confirmed) {
            addMedicineEvent(m, MedicineEventType.DETAILS_CONFIRMED, "Details confirmed", "Details were reviewed by the household member", Instant.now().minus(30, ChronoUnit.DAYS));
        }
        return m;
    }

    private void addMedicineEvent(Medicine m, MedicineEventType type, String label, String detail, Instant at) {
        MedicineEvent e = new MedicineEvent(m.getId(), m.getHouseholdId(), type, label, detail, m.getCreatedBy(), "CONSUMER");
        e.setOccurredAt(at);
        medicineEventRepository.save(e);
    }

    private Pharmacy pharmacy(String name, String ownerId, String licenceNumber, String licenceType, LocalDate licenceExpiry,
                              String address, String city, String state, String pincode, double lat, double lng,
                              String phone, String email, String ownerName, String hours, boolean delivery,
                              double deliveryFee, double minOrder, PartnerVerificationStatus status, boolean demo) {
        Pharmacy p = new Pharmacy();
        p.setOwnerId(ownerId);
        p.setName(name);
        p.setLicenceNumber(licenceNumber);
        p.setLicenceType(licenceType);
        p.setLicenceExpiry(licenceExpiry);
        p.setVerificationStatus(status);
        p.setLicenceVerified(status == PartnerVerificationStatus.VERIFIED);
        p.setLicenceVerifiedUntil(status == PartnerVerificationStatus.VERIFIED ? licenceExpiry : null);
        p.setAddressLine(address);
        p.setCity(city);
        p.setState(state);
        p.setPincode(pincode);
        p.setLat(lat);
        p.setLng(lng);
        p.setPhone(phone);
        p.setEmail(email);
        p.setOwnerName(ownerName);
        p.setBusinessHours(hours);
        p.setDeliveryAvailable(delivery);
        p.setDeliveryFee(deliveryFee);
        p.setMinOrderValue(minOrder);
        p.setDemo(demo);
        return pharmacyRepository.save(p);
    }

    private PharmacyProduct product(Pharmacy pharmacy, String name, String brand, String manufacturer, String strength,
                                    String form, MedicineCategory category, boolean rx, double price, double mrp, int stock) {
        PharmacyProduct p = new PharmacyProduct();
        p.setPharmacyId(pharmacy.getId());
        p.setName(name);
        p.setBrand(brand);
        p.setManufacturer(manufacturer);
        p.setStrength(strength);
        p.setDosageForm(form);
        p.setCategory(category);
        p.setPrescriptionRequired(rx);
        p.setPrice(price);
        p.setMrp(mrp);
        p.setStock(stock);
        p.setActive(true);
        p.setDemo(pharmacy.isDemo());
        return productRepository.save(p);
    }

    private void catalogue(String name, String description, String partner, RewardEnums.CatalogueCategory category,
                           int cost, int stock) {
        RewardCatalogueItem item = new RewardCatalogueItem();
        item.setName(name);
        item.setDescription(description);
        item.setPartnerName(partner);
        item.setCategory(category);
        item.setPointsCost(cost);
        item.setStock(stock);
        item.setActive(true);
        item.setDemo(true);
        rewardCatalogueRepository.save(item);
    }

    private CollectionItem collectionItem(Medicine m, int qty, MedicineCondition condition) {
        CollectionItem item = new CollectionItem();
        item.setMedicineId(m.getId());
        item.setMedicineName(m.getName());
        item.setCategory(m.getCategory());
        item.setQuantity(qty);
        item.setUnit(m.getUnit());
        item.setCondition(condition);
        item.setEligible(true);
        item.setHandling("STANDARD");
        item.setReasons(new ArrayList<>());
        return item;
    }

    private void collectionEvent(String collectionId, CollectionEventType type, String label, String detail, Instant at) {
        CollectionEvent e = new CollectionEvent(collectionId, type, label, detail, "SYSTEM", null);
        e.setCreatedAt(at);
        collectionEventRepository.save(e);
    }

    /**
     * Seeds an order. items: each element is either {Medicine (for name), quantity} or {String productName, quantity}.
     */
    private DeliveryAssignment seedOrder(User consumer, Pharmacy pharmacy, DeliveryPartner partner, String orderNumber,
                                         OrderStatus finalStatus, User verifier, Instant placedAt,
                                         List<Object[]> entries, boolean delivered) {
        List<OrderItem> items = new ArrayList<>();
        double subtotal = 0;
        for (Object[] entry : entries) {
            String productName = entry[0] instanceof Medicine m ? m.getName() : (String) entry[0];
            int qty = (Integer) entry[1];
            PharmacyProduct product = productRepository.findByPharmacyId(pharmacy.getId()).stream()
                    .filter(p -> p.getName().equals(productName)).findFirst().orElseThrow();
            OrderItem item = new OrderItem();
            item.setProductId(product.getId());
            item.setName(product.getName());
            item.setBrand(product.getBrand());
            item.setStrength(product.getStrength());
            item.setDosageForm(product.getDosageForm());
            item.setQuantity(qty);
            item.setUnitPrice(product.getPrice());
            item.setLineTotal(Math.round(product.getPrice() * qty * 100.0) / 100.0);
            item.setPrescriptionRequired(product.isPrescriptionRequired());
            items.add(item);
            subtotal = Math.round((subtotal + item.getLineTotal()) * 100.0) / 100.0;
        }
        double deliveryFee = pharmacy.getDeliveryFee();
        double total = Math.round((subtotal + deliveryFee) * 100.0) / 100.0;

        ShippingAddress address = new ShippingAddress(consumer.getFullName(), consumer.getPhone(),
                "42, 2nd Cross, Indiranagar", "Near 100 Feet Road", "Bengaluru", "KARNATAKA", "560038");

        Order order = new Order();
        order.setOrderNumber(orderNumber);
        order.setConsumerId(consumer.getId());
        order.setPharmacyId(pharmacy.getId());
        order.setPharmacyName(pharmacy.getName());
        order.setItems(items);
        order.setSubtotal(subtotal);
        order.setDeliveryFee(deliveryFee);
        order.setDiscount(0);
        order.setTotal(total);
        order.setStatus(finalStatus);
        order.setDeliveryAddress(address);
        order.setDeliveryOption("STANDARD");
        order.setDemo(true);
        order.setPlacedAt(placedAt);
        order.setUpdatedAt(placedAt);
        order.getTimeline().add(new OrderTimelineEntry(OrderStatus.AWAITING_PAYMENT.name(), "Order placed",
                "Complete payment to confirm your order", placedAt));
        order.getTimeline().add(new OrderTimelineEntry(OrderStatus.PAID.name(), "Payment successful",
                "Paid via UPI (demo payment provider)", placedAt.plus(2, ChronoUnit.MINUTES)));
        order.getTimeline().add(new OrderTimelineEntry(OrderStatus.PROCESSING.name(), "Pharmacy is preparing your order",
                "The pharmacy has started preparing your medicines.", placedAt.plus(25, ChronoUnit.MINUTES)));
        order = orderRepository.save(order);

        Payment payment = new Payment();
        payment.setPaymentId("pay_demo_" + orderNumber.toLowerCase().replace("-", ""));
        payment.setOrderId(order.getId());
        payment.setUserId(consumer.getId());
        payment.setAmount(total);
        payment.setCurrency("INR");
        payment.setStatus(PaymentStatus.SUCCESS);
        payment.setMethod("UPI");
        payment.setProvider("mock");
        payment.setProviderOrderId("mock_order_" + orderNumber.toLowerCase().replace("-", ""));
        payment.setPaidAt(placedAt.plus(2, ChronoUnit.MINUTES));
        paymentRepository.save(payment);

        OrderPaymentInfo paymentInfo = new OrderPaymentInfo();
        paymentInfo.setPaymentId(payment.getPaymentId());
        paymentInfo.setStatus("SUCCESS");
        paymentInfo.setMethod("UPI");
        paymentInfo.setProviderOrderId(payment.getProviderOrderId());
        paymentInfo.setPaidAt(payment.getPaidAt());
        order.setPayment(paymentInfo);

        if (finalStatus == OrderStatus.DISPATCHED) {
            order.getTimeline().add(new OrderTimelineEntry(OrderStatus.DISPATCHED.name(), "Dispatched",
                    "Handed to the delivery partner.", placedAt.plus(3, ChronoUnit.HOURS)));
            DeliveryAssignment assignment = new DeliveryAssignment();
            assignment.setOrderId(order.getId());
            assignment.setOrderNumber(orderNumber);
            assignment.setDeliveryPartnerId(partner.getId());
            assignment.setDeliveryPartnerName(partner.getName());
            assignment.setConsumerId(consumer.getId());
            assignment.setPharmacyId(pharmacy.getId());
            assignment.setPharmacyName(pharmacy.getName());
            assignment.setPickupAddress(pharmacy.getAddressLine() + ", " + pharmacy.getCity() + ", " + pharmacy.getState() + " " + pharmacy.getPincode());
            assignment.setDropAddress(address.singleLine());
            assignment.setRecipientName(consumer.getFullName());
            assignment.setRecipientPhone(consumer.getPhone());
            assignment.setItemsSummary(items.stream().map(i -> i.getName() + " × " + i.getQuantity()).reduce((a, b) -> a + ", " + b).orElse(""));
            assignment.setStatus(DeliveryAssignmentStatus.ASSIGNED);
            assignment.setDemo(true);
            assignment.setAssignedAt(placedAt.plus(3, ChronoUnit.HOURS));
            assignment.setUpdatedAt(placedAt.plus(3, ChronoUnit.HOURS));
            assignment.getTimeline().add(new DeliveryAssignment.TimelineEntry(DeliveryAssignmentStatus.ASSIGNED.name(),
                    "Assignment received", "Pick up from " + pharmacy.getName(), placedAt.plus(3, ChronoUnit.HOURS)));
            assignment = assignmentRepository.save(assignment);
            OrderDeliveryInfo info = new OrderDeliveryInfo();
            info.setAssignmentId(assignment.getId());
            info.setPartnerName(partner.getName());
            info.setStatus(DeliveryAssignmentStatus.ASSIGNED.name());
            order.setDelivery(info);
            orderRepository.save(order);
            return null;
        }

        if (delivered) {
            order.getTimeline().add(new OrderTimelineEntry(OrderStatus.DISPATCHED.name(), "Dispatched",
                    "Handed to the delivery partner.", placedAt.plus(3, ChronoUnit.HOURS)));
            order.getTimeline().add(new OrderTimelineEntry(OrderStatus.OUT_FOR_DELIVERY.name(), "Out for delivery",
                    "Your order is on the way with " + partner.getName() + ".", placedAt.plus(5, ChronoUnit.HOURS)));
            order.getTimeline().add(new OrderTimelineEntry(OrderStatus.DELIVERED.name(), "Delivered",
                    "Handover recorded with " + partner.getName() + " (recipient: " + consumer.getFullName() + ")",
                    placedAt.plus(7, ChronoUnit.HOURS)));
            DeliveryAssignment assignment = new DeliveryAssignment();
            assignment.setOrderId(order.getId());
            assignment.setOrderNumber(orderNumber);
            assignment.setDeliveryPartnerId(partner.getId());
            assignment.setDeliveryPartnerName(partner.getName());
            assignment.setConsumerId(consumer.getId());
            assignment.setPharmacyId(pharmacy.getId());
            assignment.setPharmacyName(pharmacy.getName());
            assignment.setPickupAddress(pharmacy.getAddressLine() + ", " + pharmacy.getCity() + ", " + pharmacy.getState() + " " + pharmacy.getPincode());
            assignment.setDropAddress(address.singleLine());
            assignment.setRecipientName(consumer.getFullName());
            assignment.setRecipientPhone(consumer.getPhone());
            assignment.setItemsSummary(items.stream().map(i -> i.getName() + " × " + i.getQuantity()).reduce((a, b) -> a + ", " + b).orElse(""));
            assignment.setStatus(DeliveryAssignmentStatus.ACCEPTED);
            assignment.setDemo(true);
            assignment.setAssignedAt(placedAt.plus(4, ChronoUnit.HOURS));
            assignment.setUpdatedAt(placedAt.plus(4, ChronoUnit.HOURS));
            assignment.getTimeline().add(new DeliveryAssignment.TimelineEntry(DeliveryAssignmentStatus.ASSIGNED.name(),
                    "Assignment received", "Pick up from " + pharmacy.getName(), placedAt.plus(4, ChronoUnit.HOURS)));
            assignment.getTimeline().add(new DeliveryAssignment.TimelineEntry(DeliveryAssignmentStatus.ACCEPTED.name(),
                    "Assignment accepted", null, placedAt.plus(4, ChronoUnit.HOURS).plus(10, ChronoUnit.MINUTES)));
            assignment.getTimeline().add(new DeliveryAssignment.TimelineEntry(DeliveryAssignmentStatus.PICKED_UP.name(),
                    "Picked up from pharmacy", null, placedAt.plus(5, ChronoUnit.HOURS)));
            assignment = assignmentRepository.save(assignment);
            OrderDeliveryInfo info = new OrderDeliveryInfo();
            info.setAssignmentId(assignment.getId());
            info.setPartnerName(partner.getName());
            info.setStatus(DeliveryAssignmentStatus.ACCEPTED.name());
            order.setDelivery(info);
            orderRepository.save(order);
            return assignment;
        }
        orderRepository.save(order);
        return null;
    }
}
