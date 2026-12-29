package com.medloop.admin;

import com.medloop.config.AppProperties;
import com.medloop.config.ComplianceConfig;
import com.medloop.config.ComplianceService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Public runtime configuration for the frontend: demo mode, compliance gates, and demo credentials (demo mode only). */
@RestController
@RequestMapping("/api/v1/public")
public class PublicController {

    public record DemoAccount(String role, String name, String email, String password) {
    }

    public record PublicCompliance(boolean collectionEnabled, List<String> collectionEnabledStates,
                                   boolean pharmacyOrdersEnabled, boolean rewardsEnabled) {
    }

    public record PublicConfig(boolean demoMode, String environmentLabel, PublicCompliance compliance,
                               List<DemoAccount> demoAccounts) {
    }

    private final AppProperties properties;
    private final ComplianceService complianceService;

    public PublicController(AppProperties properties, ComplianceService complianceService) {
        this.properties = properties;
        this.complianceService = complianceService;
    }

    @GetMapping("/config")
    public PublicConfig config() {
        ComplianceConfig c = complianceService.get();
        boolean demo = properties.isDemoMode();
        List<DemoAccount> accounts = demo ? List.of(
                new DemoAccount("Consumer", "Aarav Sharma", "demo@medloop.in", "Demo@1234"),
                new DemoAccount("Pharmacist & pharmacy partner", "Dr. Meera Nair", "pharmacy@medloop.in", "Demo@1234"),
                new DemoAccount("Collection partner", "Ravi Kumar", "collector@medloop.in", "Demo@1234"),
                new DemoAccount("Delivery partner", "Suresh Yadav", "delivery@medloop.in", "Demo@1234"),
                new DemoAccount("Operations & super admin", "Ananya Iyer", "admin@medloop.in", "Admin@1234"),
                new DemoAccount("Pending pharmacy applicant", "Vikram Rao", "pending@medloop.in", "Demo@1234")
        ) : List.of();
        return new PublicConfig(demo, demo ? "Demo environment — partner, pharmacy and disposal data are simulated" : "Production",
                new PublicCompliance(c.isCollectionEnabled(), c.getCollectionEnabledStates(),
                        c.isPharmacyOrdersEnabled(), c.isRewardsEnabled()), accounts);
    }
}
