package com.medloop.users;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Optional;

public interface UserRepository extends MongoRepository<User, String> {

    Optional<User> findByEmailIgnoreCase(String email);

    Optional<User> findByPhone(String phone);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByPhone(String phone);

    java.util.Optional<User> findFirstByDeliveryPartnerId(String deliveryPartnerId);

    java.util.List<User> findByPharmacyId(String pharmacyId);
}
