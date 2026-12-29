package com.medloop.payments;

import com.medloop.config.AppProperties;
import com.medloop.security.Hashing;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Demo payment provider. Never moves real money; webhook payloads are HMAC-signed with a configured secret. */
@Component
public class MockPaymentProvider implements PaymentProvider {

    private final String webhookSecret;

    public MockPaymentProvider(AppProperties properties) {
        this.webhookSecret = properties.getPayment().getWebhookSecret();
    }

    @Override
    public String name() {
        return "mock";
    }

    @Override
    public PaymentIntent createIntent(String orderId, double amount, String currency) {
        return new PaymentIntent("mock_order_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16),
                name(), amount, currency);
    }

    @Override
    public String signPayload(String payload) {
        return Hashing.hmacSha256Hex(webhookSecret, payload);
    }

    @Override
    public boolean verifySignature(String payload, String signature) {
        return signature != null && Hashing.constantTimeEquals(signPayload(payload), signature);
    }
}
