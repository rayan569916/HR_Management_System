package com.captain.requestservice.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

@Service
@Slf4j
public class ImageStorageService {

    // Uses relative path consistent with CareerServiceImpl — inside Docker this resolves to /app/uploads/gallery/
    private static final String UPLOAD_DIR = "uploads/gallery/";
    private static final String PUBLIC_PATH_PREFIX = "/public/images/gallery/";

    /**
     * Stores the uploaded image on disk using the exact same logic as CareerServiceImpl.
     * Generates a unique filename using UUID to prevent collisions and overwrite attacks.
     */
    public StoredImageInfo storeAndProcess(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Cannot store an empty or null file");
        }

        Path dir = Paths.get(UPLOAD_DIR).toAbsolutePath().normalize();
        Files.createDirectories(dir);

        String originalFilename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "image.jpg";
        String cleanName = originalFilename.replaceAll("[^a-zA-Z0-9._-]", "_");
        String fileName = "gallery_" + UUID.randomUUID() + "_" + cleanName;

        Path target = dir.resolve(fileName);
        Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);

        String publicUrl = PUBLIC_PATH_PREFIX + fileName;
        String thumbnailUrl = publicUrl; // Same URL served directly

        Integer width = null;
        Integer height = null;
        try {
            BufferedImage image = ImageIO.read(target.toFile());
            if (image != null) {
                width = image.getWidth();
                height = image.getHeight();
            }
        } catch (Exception e) {
            log.warn("Could not read image dimensions for {}: {}", fileName, e.getMessage());
        }

        return new StoredImageInfo(
                fileName,
                publicUrl,
                thumbnailUrl,
                width,
                height,
                file.getSize()
        );
    }

    /**
     * Safely deletes the image from disk, verifying that the target path
     * stays strictly within the UPLOAD_DIR boundary (mirroring CareerServiceImpl deleteStoredFile).
     */
    public void deleteFile(String fileName) {
        if (fileName == null || fileName.isBlank()) {
            return;
        }
        try {
            Path uploadRoot = Paths.get(UPLOAD_DIR).toAbsolutePath().normalize();
            Path stored = Paths.get(fileName.replace("\\", "/"));
            Path target = stored.isAbsolute()
                    ? stored.toAbsolutePath().normalize()
                    : uploadRoot.resolve(stored.getFileName()).normalize();

            if (!target.startsWith(uploadRoot)) {
                log.warn("Skipped deleting file outside gallery uploads: {}", fileName);
                return;
            }

            Files.deleteIfExists(target);
        } catch (IOException e) {
            log.error("Failed to delete gallery file: {}", fileName, e);
        }
    }

    public record StoredImageInfo(
            String fileName,
            String publicUrl,
            String thumbnailUrl,
            Integer width,
            Integer height,
            Long size
    ) {}
}
