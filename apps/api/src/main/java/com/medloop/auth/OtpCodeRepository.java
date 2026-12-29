package com.medloop.auth;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Optional;

public interface OtpCodeRepository extends MongoRepository<OtpCode, String> {

    Optional<OtpCode> findFirstByPhoneAndConsumedFalseOrderByCreatedAtDesc(String phone);

    void deleteByPhone(String phone);
}
