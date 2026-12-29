package com.medloop.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** Development/demo SMS provider. Logs the OTP instead of sending it. Replace with an SMS gateway adapter in production. */
@Component
public class LoggingSmsProvider implements SmsProvider {

    private static final Logger log = LoggerFactory.getLogger(LoggingSmsProvider.class);

    @Override
    public void sendOtp(String phone, String code) {
        log.info("[DEV SMS] OTP for {} is {} (expires in 10 minutes). Not sent to a real handset.", phone, code);
    }

    @Override
    public String providerName() {
        return "logging";
    }
}
