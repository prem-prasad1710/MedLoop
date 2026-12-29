package com.medloop.payments;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface PaymentEventRepository extends MongoRepository<PaymentEvent, String> {

    boolean existsByEventId(String eventId);
}
