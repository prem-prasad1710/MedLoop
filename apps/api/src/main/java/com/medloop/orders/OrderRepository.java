package com.medloop.orders;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface OrderRepository extends MongoRepository<Order, String> {

    Page<Order> findByConsumerId(String consumerId, Pageable pageable);

    Page<Order> findByConsumerIdAndStatus(String consumerId, OrderStatus status, Pageable pageable);

    Page<Order> findByPharmacyId(String pharmacyId, Pageable pageable);

    Page<Order> findByPharmacyIdAndStatus(String pharmacyId, OrderStatus status, Pageable pageable);

    Page<Order> findByStatus(OrderStatus status, Pageable pageable);

    List<Order> findByPharmacyId(String pharmacyId);

    List<Order> findByConsumerIdOrderByPlacedAtDesc(String consumerId);

    boolean existsByOrderNumber(String orderNumber);

    long countByStatus(OrderStatus status);
}
