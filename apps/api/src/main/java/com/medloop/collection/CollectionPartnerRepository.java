package com.medloop.collection;

import com.medloop.pharmacies.PartnerVerificationStatus;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface CollectionPartnerRepository extends MongoRepository<CollectionPartner, String> {

    List<CollectionPartner> findByVerificationStatus(PartnerVerificationStatus status);

    List<CollectionPartner> findByVerificationStatusOrderByNameAsc(PartnerVerificationStatus status);
}
