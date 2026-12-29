package com.medloop.config;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface ComplianceConfigRepository extends MongoRepository<ComplianceConfig, String> {
}
