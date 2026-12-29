package com.medloop.collection;

import com.medloop.collection.CollectionDtos.CollectionRequestDto;
import com.medloop.collection.CollectionDtos.CreateCollectionRequest;
import com.medloop.collection.CollectionDtos.EligibilityResponse;
import com.medloop.collection.CollectionDtos.EventDto;
import com.medloop.collection.CollectionDtos.HandoverRequest;
import com.medloop.collection.CollectionDtos.PartnerDto;
import com.medloop.collection.CollectionDtos.ReceiveRequest;
import com.medloop.collection.CollectionDtos.ScheduleRequest;
import com.medloop.collection.CollectionDtos.VerifyOutcomeRequest;
import com.medloop.common.PageResponse;
import com.medloop.security.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class CollectionController {

    private final CollectionService collectionService;

    public CollectionController(CollectionService collectionService) {
        this.collectionService = collectionService;
    }

    @GetMapping("/collections/eligibility")
    public EligibilityResponse eligibility(@RequestParam(required = false) String householdId,
                                           @RequestParam(required = false) List<String> medicineIds,
                                           @RequestParam(required = false) String state) {
        return collectionService.checkEligibility(SecurityUtils.currentUserId(), householdId, medicineIds, state);
    }

    @PostMapping("/collections")
    @ResponseStatus(HttpStatus.CREATED)
    public CollectionRequestDto create(@Valid @RequestBody CreateCollectionRequest request) {
        return collectionService.create(SecurityUtils.currentUserId(), request);
    }

    @GetMapping("/collections")
    public PageResponse<CollectionRequestDto> list(@RequestParam(required = false) CollectionStatus status,
                                                   @RequestParam(defaultValue = "0") int page,
                                                   @RequestParam(defaultValue = "20") int size) {
        return collectionService.list(SecurityUtils.currentUserId(), status, page, size);
    }

    @GetMapping("/collections/{id}")
    public CollectionRequestDto get(@PathVariable String id) {
        return collectionService.get(id, SecurityUtils.currentUserId());
    }

    @GetMapping("/collections/{id}/timeline")
    public List<EventDto> timeline(@PathVariable String id) {
        return collectionService.timeline(id, SecurityUtils.currentUserId());
    }

    @PostMapping("/collections/{id}/schedule")
    public CollectionRequestDto schedule(@PathVariable String id, @Valid @RequestBody ScheduleRequest request) {
        return collectionService.schedule(id, SecurityUtils.currentUserId(), request);
    }

    @PostMapping("/collections/{id}/handover")
    public CollectionRequestDto handover(@PathVariable String id, @Valid @RequestBody HandoverRequest request) {
        return collectionService.handover(id, SecurityUtils.currentUserId(), request);
    }

    @PostMapping("/collections/{id}/receive")
    public CollectionRequestDto receive(@PathVariable String id, @Valid @RequestBody ReceiveRequest request) {
        return collectionService.receive(id, SecurityUtils.currentUserId(), request);
    }

    @PostMapping("/collections/{id}/verify-outcome")
    @PreAuthorize("hasAnyRole('OPERATIONS_ADMIN','SUPER_ADMIN')")
    public CollectionRequestDto verifyOutcome(@PathVariable String id,
                                              @Valid @RequestBody VerifyOutcomeRequest request) {
        return collectionService.verifyOutcome(id, SecurityUtils.currentUserId(), request);
    }

    @PostMapping("/collections/{id}/cancel")
    public CollectionRequestDto cancel(@PathVariable String id) {
        return collectionService.cancel(id, SecurityUtils.currentUserId());
    }

    @GetMapping("/collection-partners")
    @PreAuthorize("hasAnyRole('OPERATIONS_ADMIN','SUPER_ADMIN')")
    public List<PartnerDto> partners() {
        return collectionService.listPartners();
    }
}
