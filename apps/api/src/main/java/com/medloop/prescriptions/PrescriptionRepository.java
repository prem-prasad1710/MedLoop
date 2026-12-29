package com.medloop.prescriptions;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Collection;
import java.util.List;

public interface PrescriptionRepository extends MongoRepository<Prescription, String> {

    List<Prescription> findByUploadedByOrderByCreatedAtDesc(String uploadedBy);

    List<Prescription> findByOrderIdInOrderByCreatedAtDesc(Collection<String> orderIds);
}
