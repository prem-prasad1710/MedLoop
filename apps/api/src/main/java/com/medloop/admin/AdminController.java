package com.medloop.admin;

import com.medloop.admin.AdminDtos.AdminDashboardDto;
import com.medloop.admin.AdminDtos.ComplianceDto;
import com.medloop.admin.AdminDtos.ComplianceUpdateRequest;
import com.medloop.admin.AdminDtos.PartnerItemDto;
import com.medloop.admin.AdminDtos.PartnersResponse;
import com.medloop.admin.AdminDtos.UserStatusRequest;
import com.medloop.admin.AdminDtos.VerifyPartnerRequest;
import com.medloop.audit.AuditService;
import com.medloop.audit.AuditService.AuditLogDto;
import com.medloop.collection.CollectionDtos.CollectionRequestDto;
import com.medloop.collection.CollectionStatus;
import com.medloop.common.PageResponse;
import com.medloop.orders.OrderDtos.OrderDto;
import com.medloop.orders.OrderStatus;
import com.medloop.pharmacies.PartnerVerificationStatus;
import com.medloop.security.SecurityUtils;
import com.medloop.users.Role;
import com.medloop.users.UserDtos.UserDto;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasAnyRole('OPERATIONS_ADMIN','SUPER_ADMIN')")
public class AdminController {

    private final AdminService adminService;
    private final AuditService auditService;

    public AdminController(AdminService adminService, AuditService auditService) {
        this.adminService = adminService;
        this.auditService = auditService;
    }

    @GetMapping("/dashboard")
    public AdminDashboardDto dashboard() {
        return adminService.dashboard();
    }

    @GetMapping("/users")
    public PageResponse<UserDto> users(@RequestParam(required = false) String q,
                                       @RequestParam(required = false) Role role,
                                       @RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "20") int size) {
        return adminService.users(q, role, page, size);
    }

    @PatchMapping("/users/{id}/status")
    public UserDto setUserStatus(@PathVariable String id, @Valid @RequestBody UserStatusRequest request) {
        return adminService.setUserStatus(id, request.enabled(), request.reason(), SecurityUtils.currentUserId());
    }

    @GetMapping("/partners")
    public PartnersResponse partners(@RequestParam(defaultValue = "PHARMACY") String type,
                                     @RequestParam(required = false) PartnerVerificationStatus status) {
        return adminService.partners(type, status);
    }

    @PostMapping("/partners/{id}/verify")
    public PartnerItemDto verifyPartner(@PathVariable String id, @Valid @RequestBody VerifyPartnerRequest request) {
        return adminService.verifyPartner(id, request);
    }

    @GetMapping("/collections")
    public PageResponse<CollectionRequestDto> collections(@RequestParam(required = false) CollectionStatus status,
                                                          @RequestParam(defaultValue = "0") int page,
                                                          @RequestParam(defaultValue = "20") int size) {
        return adminService.collections(status, page, size);
    }

    @GetMapping("/orders")
    public PageResponse<OrderDto> orders(@RequestParam(required = false) OrderStatus status,
                                         @RequestParam(defaultValue = "0") int page,
                                         @RequestParam(defaultValue = "20") int size) {
        return adminService.orders(status, page, size);
    }

    @GetMapping("/audit-logs")
    public PageResponse<AuditLogDto> auditLogs(@RequestParam(required = false) String action,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "20") int size) {
        return auditService.list(action, page, size);
    }

    @GetMapping("/compliance")
    public ComplianceDto compliance() {
        return adminService.compliance();
    }

    @PutMapping("/compliance")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ComplianceDto updateCompliance(@Valid @RequestBody ComplianceUpdateRequest request) {
        return adminService.updateCompliance(request, SecurityUtils.currentUser().email());
    }
}
