package com.medloop.scanner;

import com.medloop.common.ApiException;
import com.medloop.config.ComplianceService;
import com.medloop.medicines.MedicineDtos.MedicineDto;
import com.medloop.medicines.MedicineDtos.MedicineRequest;
import com.medloop.medicines.MedicineService;
import com.medloop.scanner.ScanDtos.ExtractedFields;
import com.medloop.scanner.ScanDtos.ScanResult;
import com.medloop.security.SecurityUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class ScanService {

    private static final Logger log = LoggerFactory.getLogger(ScanService.class);
    private static final Set<String> ALLOWED_TYPES = Set.of("image/jpeg", "image/jpg", "image/png", "image/webp");
    private static final Map<String, String> FIELD_LABELS = Map.of(
            "name", "medicine name",
            "brand", "brand",
            "manufacturer", "manufacturer",
            "strength", "strength",
            "dosageForm", "dosage form",
            "batchNumber", "batch number",
            "manufacturingDate", "manufacturing date",
            "expiryDate", "expiry date",
            "prescriptionRequired", "prescription requirement");

    private final OcrProvider ocrProvider;
    private final ScanRecordRepository repository;
    private final MedicineService medicineService;
    private final ComplianceService complianceService;

    public ScanService(OcrProvider ocrProvider, ScanRecordRepository repository, MedicineService medicineService,
                       ComplianceService complianceService) {
        this.ocrProvider = ocrProvider;
        this.repository = repository;
        this.medicineService = medicineService;
        this.complianceService = complianceService;
    }

    public ScanResult scan(MultipartFile file) {
        if (!complianceService.get().isOcrEnabled()) {
            throw ApiException.unprocessable("OCR_DISABLED", "Medicine scanning is currently unavailable");
        }
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("EMPTY_FILE", "Choose an image of the medicine package");
        }
        String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase();
        if (!ALLOWED_TYPES.contains(contentType)) {
            throw ApiException.badRequest("UNSUPPORTED_FILE", "Upload a JPG, PNG or WEBP image");
        }

        ScanRecord record = new ScanRecord();
        record.setUserId(SecurityUtils.currentUserId());
        record.setFilename(safeFilename(file.getOriginalFilename()));
        record.setContentType(contentType);
        record.setSize(file.getSize());
        record.setProvider(ocrProvider.name());
        record.setDemo(ocrProvider.demo());

        try {
            byte[] bytes = file.getBytes();
            OcrExtraction raw = ocrProvider.extract(bytes, contentType, record.getFilename());
            applyExtraction(record, raw);
        } catch (IOException | RuntimeException ex) {
            log.warn("OCR extraction failed: {}", ex.getMessage());
            record.setStatus(ScanStatus.FAILED);
            record.setOverallConfidence(0);
            record.setFields(new LinkedHashMap<>());
            record.setWarnings(List.of("We couldn't read this image. Please enter the medicine details manually."));
        }
        record = repository.save(record);
        return toResult(record);
    }

    private void applyExtraction(ScanRecord record, OcrExtraction raw) {
        Map<String, OcrField> clean = new LinkedHashMap<>();
        List<String> warnings = new ArrayList<>(raw.warnings() == null ? List.of() : raw.warnings());
        Map<String, OcrField> rawFields = raw.fields() == null ? Map.of() : raw.fields();

        for (String key : FIELD_LABELS.keySet()) {
            OcrField field = rawFields.get(key);
            if (field == null || field.value() == null || field.value().isBlank()) {
                continue;
            }
            if (field.confidence() < ScannerProperties.CONFIDENCE_THRESHOLD) {
                // Low confidence: discard the value rather than presenting an unreliable reading.
                warnings.add("Could not read the " + FIELD_LABELS.get(key)
                        + " confidently. Please enter it manually.");
                continue;
            }
            String value = field.value().trim();
            if (key.equals("manufacturingDate") || key.equals("expiryDate")) {
                LocalDate parsed = parseDate(value);
                if (parsed == null) {
                    warnings.add("The " + FIELD_LABELS.get(key) + " could not be understood. Please enter it manually.");
                    continue;
                }
                value = parsed.toString();
            }
            if (key.equals("prescriptionRequired")) {
                if (!value.equalsIgnoreCase("true") && !value.equalsIgnoreCase("false")) {
                    continue;
                }
                value = value.toLowerCase();
            }
            clean.put(key, new OcrField(value, Math.round(field.confidence() * 100.0) / 100.0));
        }

        if (!clean.containsKey("expiryDate")
                && !warnings.stream().anyMatch(w -> w.toLowerCase().contains("expiry"))) {
            warnings.add("Expiry date was not detected. Enter it manually from the package.");
        }

        record.setFields(clean);
        record.setOverallConfidence(Math.round(raw.overallConfidence() * 100.0) / 100.0);
        record.setWarnings(warnings);
        record.setRawText(raw.rawText());
        if (clean.isEmpty()) {
            record.setStatus(ScanStatus.FAILED);
        } else if (raw.overallConfidence() < ScannerProperties.CONFIDENCE_THRESHOLD) {
            record.setStatus(ScanStatus.LOW_CONFIDENCE);
        } else {
            record.setStatus(ScanStatus.NEEDS_REVIEW);
        }
    }

    public MedicineDto confirm(String scanId, MedicineRequest request) {
        String userId = SecurityUtils.currentUserId();
        ScanRecord record = repository.findById(scanId).orElseThrow(() -> ApiException.notFound("Scan"));
        if (!record.getUserId().equals(userId)) {
            throw ApiException.forbidden("You do not have access to this scan");
        }
        if (record.getStatus() == ScanStatus.CONFIRMED) {
            throw ApiException.conflict("SCAN_ALREADY_CONFIRMED", "This scan has already been saved to a cabinet");
        }
        MedicineDto medicine = medicineService.create(userId, request);
        record.setStatus(ScanStatus.CONFIRMED);
        record.setConfirmedMedicineId(medicine.id());
        repository.save(record);
        return medicine;
    }

    public ScanResult toResult(ScanRecord record) {
        Map<String, OcrField> fields = record.getFields() == null ? Map.of() : record.getFields();
        boolean failed = record.getStatus() == ScanStatus.FAILED && fields.isEmpty();
        ExtractedFields extracted = failed ? null : new ExtractedFields(
                value(fields, "name"),
                value(fields, "brand"),
                value(fields, "manufacturer"),
                value(fields, "strength"),
                value(fields, "dosageForm"),
                value(fields, "batchNumber"),
                value(fields, "manufacturingDate"),
                value(fields, "expiryDate"),
                fields.containsKey("prescriptionRequired")
                        ? Boolean.valueOf(value(fields, "prescriptionRequired")) : null,
                record.getOverallConfidence(),
                fields);
        String message = switch (record.getStatus()) {
            case NEEDS_REVIEW -> "Review every field against the package before saving.";
            case LOW_CONFIDENCE -> "The image was hard to read. Please enter the details manually.";
            case FAILED -> "We couldn't read this image. Please enter the details manually.";
            case CONFIRMED -> "This scan has been saved.";
        };
        return new ScanResult(record.getId(), record.getStatus().name(), record.getProvider(), record.isDemo(),
                message, record.getWarnings() == null ? List.of() : record.getWarnings(), extracted);
    }

    private String value(Map<String, OcrField> fields, String key) {
        OcrField field = fields.get(key);
        return field == null ? null : field.value();
    }

    private LocalDate parseDate(String value) {
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException ex) {
            return null;
        }
    }

    private String safeFilename(String original) {
        if (original == null || original.isBlank()) return "upload";
        String base = original.replaceAll("[\\\\/]", "_").replaceAll("[^A-Za-z0-9._-]", "_");
        return base.length() > 120 ? base.substring(base.length() - 120) : base;
    }
}
