package com.medloop.medicines;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface MedicineRepository extends MongoRepository<Medicine, String> {

    List<Medicine> findByHouseholdIdAndRecordStatus(String householdId, Medicine.RecordStatus recordStatus);

    List<Medicine> findByRecordStatus(Medicine.RecordStatus recordStatus);

    long countByHouseholdIdAndRecordStatus(String householdId, Medicine.RecordStatus recordStatus);

    List<Medicine> findByHouseholdIdAndNameIgnoreCaseAndRecordStatus(String householdId, String name,
                                                                    Medicine.RecordStatus recordStatus);

    long countByRecordStatus(Medicine.RecordStatus recordStatus);

    void deleteByHouseholdId(String householdId);
}
