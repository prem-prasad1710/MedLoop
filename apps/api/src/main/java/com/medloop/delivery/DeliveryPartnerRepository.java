package com.medloop.delivery;

import com.medloop.pharmacies.PartnerVerificationStatus;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface DeliveryPartnerRepository extends MongoRepository<DeliveryPartner, String> {

    List<DeliveryPartner> findByVerificationStatusOrderByNameAsc(PartnerVerificationStatus status);
}
