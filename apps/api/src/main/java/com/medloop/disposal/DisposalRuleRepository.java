package com.medloop.disposal;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface DisposalRuleRepository extends MongoRepository<DisposalRule, String> {

    List<DisposalRule> findByState(String state);
}
