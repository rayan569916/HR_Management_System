package com.captain.requestservice.controller;

import com.captain.requestservice.dto.GalleryResponseDto;
import com.captain.requestservice.service.GalleryService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping({"/public/gallery", "/api/public/gallery"})
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class GalleryPublicController {

    private final GalleryService galleryService;

    @GetMapping("/version")
    public ResponseEntity<Map<String, Long>> getVersion() {
        Long version = galleryService.getCurrentVersion();
        return ResponseEntity.ok(Map.of("version", version));
    }

    @GetMapping
    public ResponseEntity<GalleryResponseDto> getGallery(
            @RequestHeader(value = HttpHeaders.IF_NONE_MATCH, required = false) String ifNoneMatch) {

        Long currentVersion = galleryService.getCurrentVersion();
        String currentEtag = "\"gallery-v" + currentVersion + "\"";

        // Check ETag match
        if (ifNoneMatch != null && ifNoneMatch.equals(currentEtag)) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED)
                    .eTag(currentEtag)
                    .header(HttpHeaders.CACHE_CONTROL, "public, no-cache")
                    .build();
        }

        GalleryResponseDto response = galleryService.getPublicGallery();
        return ResponseEntity.ok()
                .eTag(currentEtag)
                .header(HttpHeaders.CACHE_CONTROL, "public, no-cache")
                .body(response);
    }
}
