package com.medloop.scanner;

import java.util.List;
import java.util.Map;

/** Raw provider output. Fields are keyed by: name, brand, manufacturer, strength, dosageForm, batchNumber, manufacturingDate, expiryDate, prescriptionRequired. */
public record OcrExtraction(Map<String, OcrField> fields, double overallConfidence, List<String> warnings,
                            String rawText) {
}
