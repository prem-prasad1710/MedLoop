package com.medloop.households;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface HouseholdMemberRepository extends MongoRepository<HouseholdMember, String> {

    List<HouseholdMember> findByHouseholdId(String householdId);

    List<HouseholdMember> findByHouseholdIdAndStatus(String householdId, HouseholdMember.Status status);

    List<HouseholdMember> findByUserIdAndStatus(String userId, HouseholdMember.Status status);

    Optional<HouseholdMember> findByHouseholdIdAndUserId(String householdId, String userId);

    List<HouseholdMember> findByEmailIgnoreCaseAndStatus(String email, HouseholdMember.Status status);

    boolean existsByHouseholdIdAndUserId(String householdId, String userId);
}
