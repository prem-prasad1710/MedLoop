package com.medloop.medicines;

import com.medloop.common.PageResponse;
import com.medloop.medicines.MedicineDtos.ExpirySummaryDto;
import com.medloop.medicines.MedicineDtos.MedicineDto;
import com.medloop.medicines.MedicineDtos.MedicineRequest;
import com.medloop.medicines.MedicineDtos.PassportDto;
import com.medloop.security.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/medicines")
public class MedicineController {

    private final MedicineService medicineService;

    public MedicineController(MedicineService medicineService) {
        this.medicineService = medicineService;
    }

    @GetMapping
    public PageResponse<MedicineDto> list(
            @RequestParam(required = false) String householdId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) ExpiryStatus status,
            @RequestParam(required = false) MedicineCategory category,
            @RequestParam(required = false) String assignedMemberId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt,desc") String sort) {
        return medicineService.list(SecurityUtils.currentUserId(), householdId, q, status, category,
                assignedMemberId, page, size, sort);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MedicineDto create(@Valid @RequestBody MedicineRequest request) {
        return medicineService.create(SecurityUtils.currentUserId(), request);
    }

    @GetMapping("/expiry-summary")
    public ExpirySummaryDto expirySummary(@RequestParam(required = false) String householdId) {
        return medicineService.expirySummary(SecurityUtils.currentUserId(), householdId);
    }

    @GetMapping("/{id}")
    public MedicineDto get(@PathVariable String id) {
        return medicineService.get(id, SecurityUtils.currentUserId());
    }

    @PutMapping("/{id}")
    public MedicineDto update(@PathVariable String id, @Valid @RequestBody MedicineRequest request) {
        return medicineService.update(id, SecurityUtils.currentUserId(), request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        medicineService.remove(id, SecurityUtils.currentUserId());
    }

    @GetMapping("/{id}/passport")
    public PassportDto passport(@PathVariable String id) {
        return medicineService.passport(id, SecurityUtils.currentUserId());
    }
}
