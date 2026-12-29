package com.medloop.scanner;

import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * DEMO OCR provider used until a real OCR vendor adapter is configured.
 * It returns deterministic sample readings so the review flow can be exercised.
 * It never fills in a field it did not "read": missing expiry dates stay absent.
 * File name hints: "lowconf" simulates an unreadable image, "noexpiry" simulates a pack with no visible expiry.
 */
@Component
public class StubOcrProvider implements OcrProvider {

    @Override
    public String name() {
        return "stub-demo";
    }

    @Override
    public boolean demo() {
        return true;
    }

    @Override
    public OcrExtraction extract(byte[] content, String contentType, String filename) {
        String lower = filename == null ? "" : filename.toLowerCase(Locale.ROOT);

        if (lower.contains("lowconf") || lower.contains("blurry")) {
            Map<String, OcrField> fields = new LinkedHashMap<>();
            fields.put("name", new OcrField("Dolo 650 Tablet", 0.38));
            fields.put("expiryDate", new OcrField("2027-09-30", 0.35));
            return new OcrExtraction(fields, 0.41,
                    List.of("The image is not clear enough to read reliably. Please enter the medicine details manually."), "");
        }

        boolean noExpiry = lower.contains("noexpiry");
        boolean prescription = lower.contains("rx");

        Map<String, OcrField> fields = new LinkedHashMap<>();
        if (prescription) {
            fields.put("name", new OcrField("Azithral 500 Tablet", 0.94));
            fields.put("brand", new OcrField("Azithral", 0.9));
            fields.put("manufacturer", new OcrField("Alembic Pharmaceuticals Ltd", 0.87));
            fields.put("strength", new OcrField("500 mg", 0.92));
            fields.put("dosageForm", new OcrField("TABLET", 0.9));
            fields.put("batchNumber", new OcrField("AZB26F072", 0.84));
            fields.put("manufacturingDate", new OcrField("2025-06-01", 0.8));
            fields.put("prescriptionRequired", new OcrField("true", 0.9));
        } else {
            fields.put("name", new OcrField("Dolo 650 Tablet", 0.95));
            fields.put("brand", new OcrField("Dolo", 0.9));
            fields.put("manufacturer", new OcrField("Micro Labs Ltd", 0.88));
            fields.put("strength", new OcrField("650 mg", 0.92));
            fields.put("dosageForm", new OcrField("TABLET", 0.9));
            fields.put("batchNumber", new OcrField("DLO26A041", 0.85));
            fields.put("manufacturingDate", new OcrField("2025-04-01", 0.8));
            fields.put("prescriptionRequired", new OcrField("false", 0.8));
        }
        if (!noExpiry) {
            fields.put("expiryDate", new OcrField("2027-09-30", 0.86));
        }
        List<String> warnings = noExpiry
                ? List.of("No expiry date was visible on the pack. Please enter it manually from the package.")
                : List.of();
        double overall = noExpiry ? 0.83 : 0.88;
        return new OcrExtraction(fields, overall, warnings,
                "Demo OCR stub output. Not a real reading of the uploaded image.");
    }
}
