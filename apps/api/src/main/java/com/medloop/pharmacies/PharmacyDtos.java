package com.medloop.pharmacies;

import com.medloop.medicines.MedicineCategory;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public final class PharmacyDtos {

    private PharmacyDtos() {
    }

    public record PharmacyDto(String id, String name, String licenceNumber, String licenceType,
                              LocalDate licenceExpiry, boolean licenceVerified, LocalDate licenceVerifiedUntil,
                              String verificationStatus, String rejectionReason, String addressLine, String city,
                              String state, String pincode, Double lat, Double lng, String phone, String email,
                              String ownerName, String businessHours, boolean deliveryAvailable, double deliveryFee,
                              double minOrderValue, Double distanceKm, boolean demo) {
        public static PharmacyDto from(Pharmacy p, Double distanceKm) {
            return new PharmacyDto(p.getId(), p.getName(), p.getLicenceNumber(), p.getLicenceType(), p.getLicenceExpiry(),
                    p.isLicenceVerified(), p.getLicenceVerifiedUntil(), p.getVerificationStatus().name(),
                    p.getRejectionReason(), p.getAddressLine(), p.getCity(), p.getState(), p.getPincode(), p.getLat(),
                    p.getLng(), p.getPhone(), p.getEmail(), p.getOwnerName(), p.getBusinessHours(),
                    p.isDeliveryAvailable(), p.getDeliveryFee(), p.getMinOrderValue(), distanceKm, p.isDemo());
        }
    }

    public record ProductDto(String id, String pharmacyId, String name, String brand, String manufacturer,
                             String strength, String dosageForm, MedicineCategory category,
                             boolean prescriptionRequired, double price, double mrp, int stock, boolean inStock,
                             boolean active, boolean demo) {
        public static ProductDto from(PharmacyProduct p) {
            return new ProductDto(p.getId(), p.getPharmacyId(), p.getName(), p.getBrand(), p.getManufacturer(),
                    p.getStrength(), p.getDosageForm(), p.getCategory(), p.isPrescriptionRequired(),
                    round2(p.getPrice()), round2(p.getMrp()), p.getStock(), p.getStock() > 0 && p.isActive(),
                    p.isActive(), p.isDemo());
        }

        private static double round2(double v) {
            return Math.round(v * 100.0) / 100.0;
        }
    }

    /** Registration/update payload for a pharmacy partner. Verification fields are never accepted from clients. */
    public record PharmacyProfileRequest(
            @NotBlank(message = "Pharmacy name is required") @Size(max = 120) String name,
            @NotBlank(message = "Licence number is required") @Size(max = 60) String licenceNumber,
            @NotBlank(message = "Licence type is required") @Size(max = 80) String licenceType,
            @NotNull(message = "Licence expiry is required") LocalDate licenceExpiry,
            @NotBlank(message = "Address is required") @Size(max = 200) String addressLine,
            @NotBlank(message = "City is required") @Size(max = 80) String city,
            @NotBlank(message = "State is required") @Size(max = 80) String state,
            @NotBlank(message = "PIN code is required") @Pattern(regexp = "^[1-9][0-9]{5}$", message = "Enter a valid 6-digit PIN code") String pincode,
            Double lat,
            Double lng,
            @NotBlank(message = "Phone is required") @Pattern(regexp = "^[6-9]\\d{9}$", message = "Enter a valid 10-digit mobile number") String phone,
            @Email(message = "Enter a valid email") String email,
            @NotBlank(message = "Owner/pharmacist name is required") @Size(max = 120) String ownerName,
            @Size(max = 120) String businessHours,
            Boolean deliveryAvailable,
            @DecimalMin(value = "0.0", message = "Delivery fee cannot be negative") Double deliveryFee,
            @DecimalMin(value = "0.0", message = "Minimum order cannot be negative") Double minOrderValue
    ) {
    }

    public record ProductRequest(
            @NotBlank(message = "Product name is required") @Size(max = 120) String name,
            @Size(max = 80) String brand,
            @Size(max = 120) String manufacturer,
            @Size(max = 40) String strength,
            @Size(max = 40) String dosageForm,
            MedicineCategory category,
            Boolean prescriptionRequired,
            @NotNull(message = "Price is required") @DecimalMin(value = "0.01", message = "Price must be greater than zero") Double price,
            @DecimalMin(value = "0.0", message = "MRP cannot be negative") Double mrp,
            @NotNull(message = "Stock is required") @Min(value = 0, message = "Stock cannot be negative") @Max(value = 100000, message = "Stock is too large") Integer stock,
            Boolean active) {
    }

    public record StockRequest(
            @NotNull(message = "Stock is required") @Min(value = 0, message = "Stock cannot be negative") @Max(value = 100000, message = "Stock is too large") Integer stock,
            Boolean active) {
    }

    public record OfferDto(String productId, String pharmacyId, String pharmacyName, double price, double mrp,
                           boolean inStock, boolean deliveryAvailable, double deliveryFee, MedicineCategory category,
                           boolean demo) {
    }

    public record ProductGroupDto(String key, String name, String brand, String strength, String dosageForm,
                                  String manufacturer, boolean prescriptionRequired, List<OfferDto> offers) {
    }

    public record ProductSearchResponse(String query, List<ProductGroupDto> groups) {
    }
}
