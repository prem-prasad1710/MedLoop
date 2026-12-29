package com.medloop.rewards;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface RewardLedgerRepository extends MongoRepository<RewardLedgerEntry, String> {

    List<RewardLedgerEntry> findByUserId(String userId);

    Page<RewardLedgerEntry> findByUserIdOrderByCreatedAtDesc(String userId, Pageable pageable);

    boolean existsByUserIdAndReferenceAndType(String userId, String reference, RewardEnums.EntryType type);

    long countByType(RewardEnums.EntryType type);

    long countByUserIdAndReasonAndType(String userId, RewardEnums.Reason reason, RewardEnums.EntryType type);

    long countByUserIdAndReason(String userId, RewardEnums.Reason reason);
}
