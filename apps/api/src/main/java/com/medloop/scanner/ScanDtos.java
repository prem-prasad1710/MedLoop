package com.medloop.scanner;

import java.util.Map;

public final class ScanDtos {

    private ScanDtos() {
    }

    public record ExtractedFields(
            String name,
            String brand,
            String manufacturer,
            String strength,
            String dosageForm,
            String batchNumber,
            String manufacturingDate,
            String expiryDate,
            Boolean prescriptionRequired,
            double overallConfidence,
            Map<String, OcrField> fields
    ) {
    }

    public record ScanResult(
            String scanId,
            String status,
            String provider,
            boolean demo,
            String message,
            java.util.List<String> warnings,
            ExtractedFields extracted
    ) {
    }
}
