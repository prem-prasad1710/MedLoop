package com.medloop.disposal;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Optional;

public interface DisposalRecordRepository extends MongoRepository<DisposalRecord, String> {

    Optional<DisposalRecord> findByCollectionId(String collectionId);

    long countByMethod(DisposalMethod method);
}
