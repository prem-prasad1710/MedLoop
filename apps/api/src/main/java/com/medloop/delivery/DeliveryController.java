package com.medloop.delivery;

import com.medloop.delivery.DeliveryDtos.AssignmentDto;
import com.medloop.delivery.DeliveryDtos.ProofRequest;
import com.medloop.delivery.DeliveryDtos.StatusRequest;
import com.medloop.security.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/delivery")
@PreAuthorize("hasRole('DELIVERY_PARTNER')")
public class DeliveryController {

    private final DeliveryService deliveryService;

    public DeliveryController(DeliveryService deliveryService) {
        this.deliveryService = deliveryService;
    }

    @GetMapping("/assignments")
    public List<AssignmentDto> assignments(@RequestParam(required = false) DeliveryAssignmentStatus status) {
        return deliveryService.listAssignments(SecurityUtils.currentUserId(), status);
    }

    @PostMapping("/assignments/{id}/accept")
    public AssignmentDto accept(@PathVariable String id) {
        return deliveryService.accept(id, SecurityUtils.currentUserId());
    }

    @PostMapping("/assignments/{id}/status")
    public AssignmentDto updateStatus(@PathVariable String id, @Valid @RequestBody StatusRequest request) {
        return deliveryService.updateStatus(id, SecurityUtils.currentUserId(), request);
    }

    @PostMapping("/assignments/{id}/proof")
    public AssignmentDto proof(@PathVariable String id, @Valid @RequestBody ProofRequest request) {
        return deliveryService.submitProof(id, SecurityUtils.currentUserId(), request);
    }
}
