package com.medloop.pharmacies;

import com.medloop.audit.AuditService;
import com.medloop.common.ApiException;
import com.medloop.common.AppClock;
import com.medloop.common.GeoUtils;
import com.medloop.pharmacies.PharmacyDtos.OfferDto;
import com.medloop.pharmacies.PharmacyDtos.PharmacyDto;
import com.medloop.pharmacies.PharmacyDtos.PharmacyProfileRequest;
import com.medloop.pharmacies.PharmacyDtos.ProductDto;
import com.medloop.pharmacies.PharmacyDtos.ProductGroupDto;
import com.medloop.pharmacies.PharmacyDtos.ProductRequest;
import com.medloop.pharmacies.PharmacyDtos.ProductSearchResponse;
import com.medloop.pharmacies.PharmacyDtos.StockRequest;
import com.medloop.security.SecurityUtils;
import com.medloop.users.User;
import com.medloop.users.UserRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

@Service
public class PharmacyService {

    private final PharmacyRepository pharmacyRepository;
    private final PharmacyProductRepository productRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public PharmacyService(PharmacyRepository pharmacyRepository, PharmacyProductRepository productRepository,
                           UserRepository userRepository, AuditService auditService) {
        this.pharmacyRepository = pharmacyRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    // ---------------------------------------------------------------- public discovery

    /** A pharmacy is sellable only while an admin has verified it and its licence is not expired. */
    public boolean isSellable(Pharmacy pharmacy) {
        if (pharmacy == null || pharmacy.getVerificationStatus() != PartnerVerificationStatus.VERIFIED) {
            return false;
        }
        LocalDate today = AppClock.today();
        if (pharmacy.getLicenceExpiry() != null && pharmacy.getLicenceExpiry().isBefore(today)) {
            return false;
        }
        return pharmacy.getLicenceVerifiedUntil() == null || !pharmacy.getLicenceVerifiedUntil().isBefore(today);
    }

    public List<PharmacyDto> listVerified(String q, Double lat, Double lng, Double radiusKm) {
        String needle = q == null ? null : q.trim().toLowerCase(Locale.ROOT);
        return pharmacyRepository.findByVerificationStatusOrderByNameAsc(PartnerVerificationStatus.VERIFIED).stream()
                .filter(this::isSellable)
                .filter(p -> needle == null || needle.isEmpty()
                        || contains(p.getName(), needle) || contains(p.getCity(), needle)
                        || contains(p.getAddressLine(), needle) || contains(p.getPincode(), needle))
                .map(p -> withDistance(p, lat, lng))
                .filter(dto -> radiusKm == null || dto.distanceKm() == null || dto.distanceKm() <= radiusKm)
                .sorted(Comparator.comparing(PharmacyDto::distanceKm, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(PharmacyDto::name, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    public List<PharmacyDto> nearby(Double lat, Double lng, Double radiusKm) {
        if (lat == null || lng == null) {
            throw ApiException.badRequest("LOCATION_REQUIRED", "Provide latitude and longitude to search nearby");
        }
        return listVerified(null, lat, lng, radiusKm == null || radiusKm <= 0 ? 10.0 : radiusKm);
    }

    public PharmacyDto getPublic(String id) {
        Pharmacy pharmacy = pharmacyRepository.findById(id).orElseThrow(() -> ApiException.notFound("Pharmacy"));
        if (!isSellable(pharmacy)) {
            throw ApiException.notFound("Pharmacy");
        }
        return PharmacyDto.from(pharmacy, null);
    }

    public List<ProductDto> products(String pharmacyId, String q) {
        Pharmacy pharmacy = pharmacyRepository.findById(pharmacyId).orElseThrow(() -> ApiException.notFound("Pharmacy"));
        if (!isSellable(pharmacy)) {
            throw ApiException.notFound("Pharmacy");
        }
        return filterProducts(productRepository.findByPharmacyIdAndActiveTrue(pharmacyId), q);
    }

    /** Price transparency: groups equivalent listings from verified pharmacies, cheapest first. */
    public ProductSearchResponse searchProducts(String q) {
        String needle = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        if (needle.isEmpty()) {
            return new ProductSearchResponse("", List.of());
        }
        Map<String, Pharmacy> sellable = new LinkedHashMap<>();
        for (Pharmacy p : pharmacyRepository.findByVerificationStatusOrderByNameAsc(PartnerVerificationStatus.VERIFIED)) {
            if (isSellable(p)) sellable.put(p.getId(), p);
        }
        List<PharmacyProduct> matches = productRepository.findByPharmacyIdInAndActiveTrue(new ArrayList<>(sellable.keySet())).stream()
                .filter(p -> contains(p.getName(), needle) || contains(p.getBrand(), needle)
                        || contains(p.getManufacturer(), needle) || contains(p.getStrength(), needle))
                .toList();

        Map<String, List<PharmacyProduct>> grouped = new LinkedHashMap<>();
        for (PharmacyProduct p : matches) {
            String key = (p.getName() + "|" + nullSafe(p.getStrength()) + "|" + nullSafe(p.getDosageForm())).toLowerCase(Locale.ROOT);
            grouped.computeIfAbsent(key, k -> new ArrayList<>()).add(p);
        }
        List<ProductGroupDto> groups = new ArrayList<>();
        for (Map.Entry<String, List<PharmacyProduct>> entry : grouped.entrySet()) {
            List<PharmacyProduct> items = entry.getValue();
            PharmacyProduct first = items.get(0);
            List<OfferDto> offers = items.stream()
                    .map(p -> {
                        Pharmacy ph = sellable.get(p.getPharmacyId());
                        return new OfferDto(p.getId(), ph.getId(), ph.getName(), p.getPrice(), p.getMrp(), p.getStock() > 0,
                                ph.isDeliveryAvailable(), ph.getDeliveryFee(), p.getCategory(), p.isDemo());
                    })
                    .sorted(Comparator.comparingDouble(OfferDto::price))
                    .toList();
            groups.add(new ProductGroupDto(entry.getKey(), first.getName(), first.getBrand(), first.getStrength(),
                    first.getDosageForm(), first.getManufacturer(), first.isPrescriptionRequired(), offers));
        }
        groups.sort(Comparator.comparing(ProductGroupDto::name, String.CASE_INSENSITIVE_ORDER));
        return new ProductSearchResponse(q.trim(), groups);
    }

    // ---------------------------------------------------------------- partner self-service

    public PharmacyDto apply(String userId, PharmacyProfileRequest req) {
        User user = userRepository.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        if (user.getPharmacyId() != null) {
            throw ApiException.conflict("PHARMACY_EXISTS", "You already have a pharmacy profile");
        }
        String licenceNumber = req.licenceNumber().trim().toUpperCase(Locale.ROOT);
        if (pharmacyRepository.existsByLicenceNumber(licenceNumber)) {
            throw ApiException.conflict("LICENCE_IN_USE", "A pharmacy with this licence number is already registered");
        }
        Pharmacy pharmacy = new Pharmacy();
        pharmacy.setOwnerId(userId);
        pharmacy.setVerificationStatus(PartnerVerificationStatus.PENDING);
        pharmacy.setLicenceVerified(false);
        pharmacy.setDemo(false);
        applyProfile(pharmacy, req);
        pharmacy = pharmacyRepository.save(pharmacy);
        user.setPharmacyId(pharmacy.getId());
        userRepository.save(user);
        auditService.log("PHARMACY_APPLICATION_SUBMITTED", "Pharmacy", pharmacy.getId(),
                "Pharmacy application submitted: " + pharmacy.getName() + " (" + licenceNumber + ")");
        return PharmacyDto.from(pharmacy, null);
    }

    public PharmacyDto me(String userId) {
        Pharmacy pharmacy = requireOwnedPharmacy(userId);
        return PharmacyDto.from(pharmacy, null);
    }

    public PharmacyDto updateMe(String userId, PharmacyProfileRequest req) {
        Pharmacy pharmacy = requireOwnedPharmacy(userId);
        String licenceNumber = req.licenceNumber().trim().toUpperCase(Locale.ROOT);
        if (!licenceNumber.equals(pharmacy.getLicenceNumber()) && pharmacyRepository.existsByLicenceNumber(licenceNumber)) {
            throw ApiException.conflict("LICENCE_IN_USE", "A pharmacy with this licence number is already registered");
        }
        boolean licenceChanged = !licenceNumber.equals(pharmacy.getLicenceNumber())
                || !Objects.equals(req.licenceExpiry(), pharmacy.getLicenceExpiry())
                || !Objects.equals(req.licenceType(), pharmacy.getLicenceType())
                || !req.state().trim().equalsIgnoreCase(pharmacy.getState());
        applyProfile(pharmacy, req);
        if (licenceChanged && pharmacy.getVerificationStatus() != PartnerVerificationStatus.PENDING) {
            // Changing licence details requires fresh admin verification.
            pharmacy.setVerificationStatus(PartnerVerificationStatus.PENDING);
            pharmacy.setLicenceVerified(false);
            pharmacy.setLicenceVerifiedUntil(null);
            pharmacy.setRejectionReason(null);
        }
        pharmacy = pharmacyRepository.save(pharmacy);
        auditService.log("PHARMACY_PROFILE_UPDATED", "Pharmacy", pharmacy.getId(),
                "Pharmacy profile updated" + (licenceChanged ? " (licence details changed — verification reset to pending)" : ""));
        return PharmacyDto.from(pharmacy, null);
    }

    public List<ProductDto> myProducts(String userId) {
        Pharmacy pharmacy = requireOwnedPharmacy(userId);
        return productRepository.findByPharmacyId(pharmacy.getId()).stream()
                .sorted(Comparator.comparing(PharmacyProduct::getName, String.CASE_INSENSITIVE_ORDER))
                .map(ProductDto::from).toList();
    }

    public ProductDto addProduct(String userId, ProductRequest req) {
        Pharmacy pharmacy = requireOwnedPharmacy(userId);
        PharmacyProduct product = new PharmacyProduct();
        product.setPharmacyId(pharmacy.getId());
        product.setDemo(pharmacy.isDemo());
        applyProduct(product, req);
        return ProductDto.from(productRepository.save(product));
    }

    public ProductDto updateProduct(String userId, String productId, ProductRequest req) {
        Pharmacy pharmacy = requireOwnedPharmacy(userId);
        PharmacyProduct product = requireOwnedProduct(pharmacy.getId(), productId);
        applyProduct(product, req);
        return ProductDto.from(productRepository.save(product));
    }

    public ProductDto patchStock(String userId, String productId, StockRequest req) {
        Pharmacy pharmacy = requireOwnedPharmacy(userId);
        PharmacyProduct product = requireOwnedProduct(pharmacy.getId(), productId);
        product.setStock(req.stock());
        if (req.active() != null) product.setActive(req.active());
        return ProductDto.from(productRepository.save(product));
    }

    // ---------------------------------------------------------------- helpers used by other modules

    public Pharmacy requireOwnedPharmacy(String userId) {
        User user = userRepository.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        if (user.getPharmacyId() == null) {
            throw ApiException.forbidden("No pharmacy is linked to your account");
        }
        return pharmacyRepository.findById(user.getPharmacyId())
                .orElseThrow(() -> ApiException.notFound("Pharmacy"));
    }

    public Pharmacy requireSellablePharmacy(String pharmacyId) {
        Pharmacy pharmacy = pharmacyRepository.findById(pharmacyId).orElseThrow(() -> ApiException.notFound("Pharmacy"));
        if (!isSellable(pharmacy)) {
            throw ApiException.unprocessable("PHARMACY_NOT_VERIFIED",
                    "This pharmacy is not verified to fulfil orders right now");
        }
        return pharmacy;
    }

    private PharmacyProduct requireOwnedProduct(String pharmacyId, String productId) {
        PharmacyProduct product = productRepository.findById(productId).orElseThrow(() -> ApiException.notFound("Product"));
        if (!product.getPharmacyId().equals(pharmacyId)) {
            throw ApiException.forbidden("This product belongs to another pharmacy");
        }
        return product;
    }

    private void applyProfile(Pharmacy p, PharmacyProfileRequest req) {
        p.setName(req.name().trim());
        p.setLicenceNumber(req.licenceNumber().trim().toUpperCase(Locale.ROOT));
        p.setLicenceType(req.licenceType().trim());
        p.setLicenceExpiry(req.licenceExpiry());
        p.setAddressLine(req.addressLine().trim());
        p.setCity(req.city().trim());
        p.setState(req.state().trim().toUpperCase(Locale.ROOT));
        p.setPincode(req.pincode().trim());
        p.setLat(req.lat());
        p.setLng(req.lng());
        p.setPhone(req.phone().trim());
        p.setEmail(req.email() == null ? null : req.email().trim());
        p.setOwnerName(req.ownerName().trim());
        p.setBusinessHours(req.businessHours() == null || req.businessHours().isBlank() ? null : req.businessHours().trim());
        p.setDeliveryAvailable(req.deliveryAvailable() == null || req.deliveryAvailable());
        p.setDeliveryFee(req.deliveryFee() == null ? 0 : round2(req.deliveryFee()));
        p.setMinOrderValue(req.minOrderValue() == null ? 0 : round2(req.minOrderValue()));
    }

    private void applyProduct(PharmacyProduct p, ProductRequest req) {
        p.setName(req.name().trim());
        p.setBrand(trimToNull(req.brand()));
        p.setManufacturer(trimToNull(req.manufacturer()));
        p.setStrength(trimToNull(req.strength()));
        p.setDosageForm(trimToNull(req.dosageForm()));
        p.setCategory(req.category() == null ? com.medloop.medicines.MedicineCategory.OTHER : req.category());
        p.setPrescriptionRequired(req.prescriptionRequired() != null && req.prescriptionRequired());
        p.setPrice(round2(req.price()));
        p.setMrp(req.mrp() == null ? round2(req.price()) : round2(req.mrp()));
        p.setStock(req.stock());
        p.setActive(req.active() == null || req.active());
    }

    private List<ProductDto> filterProducts(List<PharmacyProduct> products, String q) {
        String needle = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        return products.stream()
                .filter(p -> needle.isEmpty() || contains(p.getName(), needle) || contains(p.getBrand(), needle)
                        || contains(p.getManufacturer(), needle) || contains(p.getStrength(), needle))
                .sorted(Comparator.comparing(PharmacyProduct::getName, String.CASE_INSENSITIVE_ORDER))
                .map(ProductDto::from).toList();
    }

    private PharmacyDto withDistance(Pharmacy p, Double lat, Double lng) {
        Double distance = null;
        if (lat != null && lng != null && p.getLat() != null && p.getLng() != null) {
            distance = GeoUtils.round2(GeoUtils.distanceKm(lat, lng, p.getLat(), p.getLng()));
        }
        return PharmacyDto.from(p, distance);
    }

    private boolean contains(String value, String needle) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(needle);
    }

    private String nullSafe(String s) {
        return s == null ? "" : s;
    }

    private String trimToNull(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    private double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }
}
