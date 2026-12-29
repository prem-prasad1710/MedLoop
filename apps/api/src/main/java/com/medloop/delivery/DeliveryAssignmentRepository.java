package com.medloop.delivery;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface DeliveryAssignmentRepository extends MongoRepository<DeliveryAssignment, String> {

    List<DeliveryAssignment> findByDeliveryPartnerIdOrderByAssignedAtDesc(String deliveryPartnerId);

    List<DeliveryAssignment> findByDeliveryPartnerIdAndStatusOrderByAssignedAtDesc(String deliveryPartnerId,
                                                                                     DeliveryAssignmentStatus status);

    Optional<DeliveryAssignment> findByOrderId(String orderId);
}
