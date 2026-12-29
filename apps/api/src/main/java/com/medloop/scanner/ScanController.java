package com.medloop.scanner;

import com.medloop.medicines.MedicineDtos.MedicineDto;
import com.medloop.medicines.MedicineDtos.MedicineRequest;
import com.medloop.scanner.ScanDtos.ScanResult;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/medicines/scan")
public class ScanController {

    private final ScanService scanService;

    public ScanController(ScanService scanService) {
        this.scanService = scanService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ScanResult scan(@RequestParam("file") MultipartFile file) {
        return scanService.scan(file);
    }

    @PostMapping("/{scanId}/confirm")
    @ResponseStatus(HttpStatus.CREATED)
    public MedicineDto confirm(@PathVariable String scanId, @Valid @RequestBody MedicineRequest request) {
        return scanService.confirm(scanId, request);
    }
}
