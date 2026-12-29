package com.medloop.scanner;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface ScanRecordRepository extends MongoRepository<ScanRecord, String> {
}
