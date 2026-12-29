package com.medloop.prescriptions;

/** Private object storage abstraction (local directory for MVP, S3/Cloudinary private bucket in production). */
public interface FileStorage {

    void store(String key, byte[] content, String contentType);

    byte[] load(String key);

    void delete(String key);
}
