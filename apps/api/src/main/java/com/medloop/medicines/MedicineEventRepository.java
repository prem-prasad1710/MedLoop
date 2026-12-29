package com.medloop.medicines;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface MedicineEventRepository extends MongoRepository<MedicineEvent, String> {

    List<MedicineEvent> findByMedicineIdOrderByOccurredAtAsc(String medicineId);

    boolean existsByMedicineIdAndTypeAndDetailContaining(String medicineId, MedicineEventType type, String detail);

    void deleteByHouseholdId(String householdId);
}
