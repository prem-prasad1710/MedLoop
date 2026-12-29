package com.medloop.collection;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface CollectionEventRepository extends MongoRepository<CollectionEvent, String> {

    List<CollectionEvent> findByCollectionIdOrderByCreatedAtAsc(String collectionId);

    boolean existsByDedupeKey(String dedupeKey);
}
