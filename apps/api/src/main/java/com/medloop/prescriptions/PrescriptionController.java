package com.medloop.prescriptions;

import com.medloop.prescriptions.PrescriptionDtos.PrescriptionDto;
import com.medloop.prescriptions.PrescriptionDtos.ReviewRequest;
import com.medloop.prescriptions.PrescriptionDtos.StoredFile;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/api/v1/prescriptions")
public class PrescriptionController {

    private final PrescriptionService prescriptionService;

    public PrescriptionController(PrescriptionService prescriptionService) {
        this.prescriptionService = prescriptionService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public PrescriptionDto upload(@RequestParam("file") MultipartFile file,
                                  @RequestParam(required = false) String orderId) {
        return prescriptionService.upload(file, orderId);
    }

    @GetMapping
    public List<PrescriptionDto> list() {
        return prescriptionService.list();
    }

    @GetMapping("/{id}")
    public PrescriptionDto get(@PathVariable String id) {
        return prescriptionService.get(id);
    }

    @GetMapping("/{id}/file")
    public ResponseEntity<byte[]> file(@PathVariable String id) {
        StoredFile file = prescriptionService.file(id);
        MediaType mediaType;
        try {
            mediaType = MediaType.parseMediaType(file.contentType());
        } catch (Exception e) {
            mediaType = MediaType.APPLICATION_OCTET_STREAM;
        }
        return ResponseEntity.ok()
                .contentType(mediaType)
                .cacheControl(CacheControl.noStore().cachePrivate())
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline().filename(file.fileName(), StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .body(file.content());
    }

    @PostMapping("/{id}/review")
    @PreAuthorize("hasRole('PHARMACIST')")
    public PrescriptionDto review(@PathVariable String id, @Valid @RequestBody ReviewRequest request) {
        return prescriptionService.review(id, request);
    }
}
