package com.medloop.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.config.EnableMongoAuditing;

/**
 * Enables auditing annotations (@CreatedDate / @LastModifiedDate).
 * Financial and ledger atomicity relies on unique indexes and idempotent event documents,
 * which work on both standalone MongoDB (development) and Atlas replica sets (production).
 */
@Configuration
@EnableMongoAuditing
public class MongoConfig {
}
