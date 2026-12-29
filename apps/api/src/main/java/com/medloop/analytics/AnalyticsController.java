package com.medloop.analytics;

import com.medloop.analytics.AnalyticsDtos.AuditCompleteRequest;
import com.medloop.analytics.AnalyticsDtos.AuditCompleteResponse;
import com.medloop.analytics.AnalyticsDtos.DashboardDto;
import com.medloop.analytics.AnalyticsDtos.HouseholdAuditDto;
import com.medloop.analytics.AnalyticsDtos.ImpactProfileDto;
import com.medloop.analytics.AnalyticsDtos.WasteInsightsDto;
import com.medloop.security.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/analytics")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/dashboard")
    public DashboardDto dashboard(@RequestParam(required = false) String householdId) {
        return analyticsService.dashboard(SecurityUtils.currentUserId(), householdId);
    }

    @GetMapping("/household-audit")
    public HouseholdAuditDto householdAudit(@RequestParam(required = false) String householdId) {
        return analyticsService.householdAudit(SecurityUtils.currentUserId(), householdId);
    }

    @PostMapping("/household-audit/complete")
    public AuditCompleteResponse completeAudit(@Valid @RequestBody AuditCompleteRequest request) {
        return analyticsService.completeAudit(SecurityUtils.currentUserId(), request.householdId());
    }

    @GetMapping("/waste-insights")
    public WasteInsightsDto wasteInsights(@RequestParam(required = false) String householdId) {
        return analyticsService.wasteInsights(SecurityUtils.currentUserId(), householdId);
    }

    @GetMapping("/impact-profile")
    public ImpactProfileDto impactProfile() {
        return analyticsService.impactProfile(SecurityUtils.currentUserId());
    }
}
