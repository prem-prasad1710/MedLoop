package com.medloop.pharmacies;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface PharmacyRepository extends MongoRepository<Pharmacy, String> {

    List<Pharmacy> findByVerificationStatus(PartnerVerificationStatus status);

    List<Pharmacy> findByVerificationStatusOrderByNameAsc(PartnerVerificationStatus status);

    Optional<Pharmacy> findByOwnerId(String ownerId);

    boolean existsByLicenceNumber(String licenceNumber);

    long countByVerificationStatus(PartnerVerificationStatus status);
}
