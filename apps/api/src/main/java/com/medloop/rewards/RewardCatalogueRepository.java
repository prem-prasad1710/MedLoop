package com.medloop.rewards;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface RewardCatalogueRepository extends MongoRepository<RewardCatalogueItem, String> {

    List<RewardCatalogueItem> findByActiveTrueOrderByPointsCostAsc();
}
