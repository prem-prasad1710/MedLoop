package com.medloop.auth;

/** Abstraction over SMS/OTP providers so an Indian SMS gateway can be plugged in without touching auth logic. */
public interface SmsProvider {

    void sendOtp(String phone, String code);

    String providerName();
}
