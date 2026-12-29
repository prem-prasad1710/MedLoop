package com.medloop.prescriptions;

import com.medloop.common.ApiException;
import com.medloop.config.AppProperties;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.regex.Pattern;

/**
 * Stores files in a private directory outside any web root. Keys are server-generated identifiers,
 * never user-supplied paths. Nothing here is mapped to a public HTTP resource handler.
 */
@Component
public class LocalPrivateFileStorage implements FileStorage {

    private static final Pattern SAFE_KEY = Pattern.compile("^[a-zA-Z0-9_-]{8,80}$");

    private final Path root;

    public LocalPrivateFileStorage(AppProperties properties) {
        this.root = Paths.get(properties.getStorageDir()).toAbsolutePath().normalize();
    }

    @Override
    public void store(String key, byte[] content, String contentType) {
        Path target = resolve(key);
        try {
            Files.createDirectories(root);
            Files.write(target, content);
        } catch (IOException e) {
            throw new IllegalStateException("Unable to store private file", e);
        }
    }

    @Override
    public byte[] load(String key) {
        Path target = resolve(key);
        if (!Files.exists(target)) {
            throw ApiException.notFound("Prescription file");
        }
        try {
            return Files.readAllBytes(target);
        } catch (IOException e) {
            throw new IllegalStateException("Unable to read private file", e);
        }
    }

    @Override
    public void delete(String key) {
        try {
            Files.deleteIfExists(resolve(key));
        } catch (IOException ignored) {
            // Deleting a missing private file is not an error for callers.
        }
    }

    private Path resolve(String key) {
        if (key == null || !SAFE_KEY.matcher(key).matches()) {
            throw ApiException.badRequest("INVALID_FILE_KEY", "Invalid file reference");
        }
        Path resolved = root.resolve(key).normalize();
        if (!resolved.startsWith(root)) {
            throw ApiException.badRequest("INVALID_FILE_KEY", "Invalid file reference");
        }
        return resolved;
    }
}
