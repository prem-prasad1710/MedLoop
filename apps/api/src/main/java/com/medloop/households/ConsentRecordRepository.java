package com.medloop.households;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface ConsentRecordRepository extends MongoRepository<ConsentRecord, String> {

    List<ConsentRecord> findByHouseholdIdAndUserIdOrderByCreatedAtDesc(String householdId, String userId);
}
