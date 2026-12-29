package com.medloop.payments;

/** Payment gateway abstraction (Razorpay adapter can replace the mock without changing order logic). */
public interface PaymentProvider {

    String name();

    PaymentIntent createIntent(String orderId, double amount, String currency);

    String signPayload(String payload);

    boolean verifySignature(String payload, String signature);
}
