package com.medloop.notifications;

/** Abstraction over transactional email providers (Resend / SendGrid adapters plug in here). */
public interface EmailProvider {

    void send(String toEmail, String subject, String body);
}
