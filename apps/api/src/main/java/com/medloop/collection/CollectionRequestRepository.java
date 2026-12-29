package com.medloop.collection;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Collection;
import java.util.List;

public interface CollectionRequestRepository extends MongoRepository<CollectionRequest, String> {

    Page<CollectionRequest> findByHouseholdIdIn(Collection<String> householdIds, Pageable pageable);

    Page<CollectionRequest> findByHouseholdIdInAndStatus(Collection<String> householdIds, CollectionStatus status,
                                                         Pageable pageable);

    Page<CollectionRequest> findByStatus(CollectionStatus status, Pageable pageable);

    Page<CollectionRequest> findByPartnerId(String partnerId, Pageable pageable);

    Page<CollectionRequest> findByPartnerIdAndStatus(String partnerId, CollectionStatus status, Pageable pageable);

    long countByStatus(CollectionStatus status);

    long countByHouseholdIdAndStatusIn(String householdId, Collection<CollectionStatus> statuses);

    List<CollectionRequest> findByHouseholdIdAndStatus(String householdId, CollectionStatus status);

    List<CollectionRequest> findByRequestedByAndStatus(String requestedBy, CollectionStatus status);

    long countByRequestedByAndStatusIn(String requestedBy, Collection<CollectionStatus> statuses);

    long countByStatusIn(Collection<CollectionStatus> statuses);
}
