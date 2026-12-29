package com.medloop.pharmacies;

import com.medloop.pharmacies.PharmacyDtos.PharmacyDto;
import com.medloop.pharmacies.PharmacyDtos.PharmacyProfileRequest;
import com.medloop.pharmacies.PharmacyDtos.ProductDto;
import com.medloop.pharmacies.PharmacyDtos.ProductRequest;
import com.medloop.pharmacies.PharmacyDtos.ProductSearchResponse;
import com.medloop.pharmacies.PharmacyDtos.StockRequest;
import com.medloop.security.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class PharmacyController {

    private final PharmacyService pharmacyService;

    public PharmacyController(PharmacyService pharmacyService) {
        this.pharmacyService = pharmacyService;
    }

    // ---- public marketplace (verified pharmacies only)

    @GetMapping("/pharmacies")
    public List<PharmacyDto> list(@RequestParam(required = false) String q,
                                  @RequestParam(required = false) Double lat,
                                  @RequestParam(required = false) Double lng,
                                  @RequestParam(required = false) Double radiusKm) {
        return pharmacyService.listVerified(q, lat, lng, radiusKm);
    }

    @GetMapping("/pharmacies/nearby")
    public List<PharmacyDto> nearby(@RequestParam Double lat, @RequestParam Double lng,
                                    @RequestParam(defaultValue = "10") Double radiusKm) {
        return pharmacyService.nearby(lat, lng, radiusKm);
    }

    @GetMapping("/pharmacies/{id}")
    public PharmacyDto get(@PathVariable String id) {
        return pharmacyService.getPublic(id);
    }

    @GetMapping("/pharmacies/{id}/products")
    public List<ProductDto> products(@PathVariable String id, @RequestParam(required = false) String q) {
        return pharmacyService.products(id, q);
    }

    @GetMapping("/products/search")
    public ProductSearchResponse search(@RequestParam(required = false) String q) {
        return pharmacyService.searchProducts(q);
    }

    // ---- pharmacy partner self-service

    @PostMapping("/pharmacies/apply")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('PHARMACY_PARTNER')")
    public PharmacyDto apply(@Valid @RequestBody PharmacyProfileRequest request) {
        return pharmacyService.apply(SecurityUtils.currentUserId(), request);
    }

    @GetMapping("/pharmacies/me")
    @PreAuthorize("hasAnyRole('PHARMACY_PARTNER','PHARMACIST')")
    public PharmacyDto me() {
        return pharmacyService.me(SecurityUtils.currentUserId());
    }

    @PutMapping("/pharmacies/me")
    @PreAuthorize("hasRole('PHARMACY_PARTNER')")
    public PharmacyDto updateMe(@Valid @RequestBody PharmacyProfileRequest request) {
        return pharmacyService.updateMe(SecurityUtils.currentUserId(), request);
    }

    @GetMapping("/pharmacies/me/products")
    @PreAuthorize("hasAnyRole('PHARMACY_PARTNER','PHARMACIST')")
    public List<ProductDto> myProducts() {
        return pharmacyService.myProducts(SecurityUtils.currentUserId());
    }

    @PostMapping("/pharmacies/me/products")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('PHARMACY_PARTNER')")
    public ProductDto addProduct(@Valid @RequestBody ProductRequest request) {
        return pharmacyService.addProduct(SecurityUtils.currentUserId(), request);
    }

    @PutMapping("/pharmacies/me/products/{id}")
    @PreAuthorize("hasRole('PHARMACY_PARTNER')")
    public ProductDto updateProduct(@PathVariable String id, @Valid @RequestBody ProductRequest request) {
        return pharmacyService.updateProduct(SecurityUtils.currentUserId(), id, request);
    }

    @PatchMapping("/pharmacies/me/products/{id}/stock")
    @PreAuthorize("hasRole('PHARMACY_PARTNER')")
    public ProductDto patchStock(@PathVariable String id, @Valid @RequestBody StockRequest request) {
        return pharmacyService.patchStock(SecurityUtils.currentUserId(), id, request);
    }
}
