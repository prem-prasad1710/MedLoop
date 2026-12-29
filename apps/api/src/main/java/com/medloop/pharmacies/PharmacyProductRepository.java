package com.medloop.pharmacies;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface PharmacyProductRepository extends MongoRepository<PharmacyProduct, String> {

    List<PharmacyProduct> findByPharmacyIdAndActiveTrue(String pharmacyId);

    List<PharmacyProduct> findByPharmacyId(String pharmacyId);

    List<PharmacyProduct> findByActiveTrue();

    List<PharmacyProduct> findByPharmacyIdInAndActiveTrue(List<String> pharmacyIds);

    void deleteByPharmacyId(String pharmacyId);
}
