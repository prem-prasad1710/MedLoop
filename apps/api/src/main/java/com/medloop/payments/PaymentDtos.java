package com.medloop.payments;

import jakarta.validation.constraints.NotBlank;

public final class PaymentDtos {

    private PaymentDtos() {
    }

    public record WebhookRequest(
            @NotBlank String eventId,
            @NotBlank String paymentId,
            @NotBlank String orderId,
            @NotBlank String status) {
    }

    public record WebhookResponse(boolean received, boolean duplicate) {
    }
}
