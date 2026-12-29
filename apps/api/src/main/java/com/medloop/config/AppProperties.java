package com.medloop.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.ArrayList;
import java.util.List;

@ConfigurationProperties(prefix = "medloop")
public class AppProperties {

    private String jwtSecret;
    private long accessTokenMinutes = 120;
    private long refreshTokenDays = 7;
    private boolean demoMode = false;
    private String storageDir = "./.data/private-files";
    private String webOrigin = "http://localhost:5173";
    private List<String> defaultCollectionStates = new ArrayList<>(List.of("KARNATAKA"));
    private boolean rateLimitEnabled = true;
    private final Payment payment = new Payment();

    public static class Payment {
        private String webhookSecret = "medloop-dev-webhook-secret";
        private String provider = "mock";

        public String getWebhookSecret() {
            return webhookSecret;
        }

        public void setWebhookSecret(String webhookSecret) {
            this.webhookSecret = webhookSecret;
        }

        public String getProvider() {
            return provider;
        }

        public void setProvider(String provider) {
            this.provider = provider;
        }
    }

    public String getJwtSecret() {
        return jwtSecret;
    }

    public void setJwtSecret(String jwtSecret) {
        this.jwtSecret = jwtSecret;
    }

    public long getAccessTokenMinutes() {
        return accessTokenMinutes;
    }

    public void setAccessTokenMinutes(long accessTokenMinutes) {
        this.accessTokenMinutes = accessTokenMinutes;
    }

    public long getRefreshTokenDays() {
        return refreshTokenDays;
    }

    public void setRefreshTokenDays(long refreshTokenDays) {
        this.refreshTokenDays = refreshTokenDays;
    }

    public boolean isDemoMode() {
        return demoMode;
    }

    public void setDemoMode(boolean demoMode) {
        this.demoMode = demoMode;
    }

    public String getStorageDir() {
        return storageDir;
    }

    public void setStorageDir(String storageDir) {
        this.storageDir = storageDir;
    }

    public String getWebOrigin() {
        return webOrigin;
    }

    public void setWebOrigin(String webOrigin) {
        this.webOrigin = webOrigin;
    }

    public List<String> getDefaultCollectionStates() {
        return defaultCollectionStates;
    }

    public void setDefaultCollectionStates(List<String> defaultCollectionStates) {
        this.defaultCollectionStates = defaultCollectionStates;
    }

    public boolean isRateLimitEnabled() {
        return rateLimitEnabled;
    }

    public void setRateLimitEnabled(boolean rateLimitEnabled) {
        this.rateLimitEnabled = rateLimitEnabled;
    }

    public Payment getPayment() {
        return payment;
    }
}
