package com.medloop.common;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/** Platform time helpers. MedLoop operates for Indian households, so calendar dates use IST. */
public final class AppClock {

    public static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");

    private AppClock() {
    }

    public static LocalDate today() {
        return LocalDate.now(ZONE);
    }

    public static Instant now() {
        return Instant.now();
    }
}
