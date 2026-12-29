package com.medloop.notifications;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
public class LoggingEmailProvider implements EmailProvider {

    private static final Logger log = LoggerFactory.getLogger(LoggingEmailProvider.class);

    @Override
    public void send(String toEmail, String subject, String body) {
        log.info("[DEV EMAIL] to={} subject={}", toEmail, subject);
    }
}
