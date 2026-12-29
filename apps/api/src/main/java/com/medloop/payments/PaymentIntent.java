package com.medloop.payments;

public record PaymentIntent(String providerOrderId, String provider, double amount, String currency) {
}
