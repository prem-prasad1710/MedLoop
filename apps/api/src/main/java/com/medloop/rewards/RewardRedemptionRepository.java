package com.medloop.rewards;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface RewardRedemptionRepository extends MongoRepository<RewardRedemption, String> {

    List<RewardRedemption> findByUserIdOrderByCreatedAtDesc(String userId);

    Optional<RewardRedemption> findByIdempotencyKey(String idempotencyKey);
}
