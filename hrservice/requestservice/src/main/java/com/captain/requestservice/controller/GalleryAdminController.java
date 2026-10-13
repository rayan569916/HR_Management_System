package com.captain.requestservice.controller;

import com.captain.requestservice.dto.GalleryAdminRequests;
import com.captain.requestservice.entity.GalleryImage;
import com.captain.requestservice.service.GalleryService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping({"/admin/gallery", "/api/admin/gallery"})
@RequiredArgsConstructor
public class GalleryAdminController {

    private final GalleryService galleryService;

    @GetMapping
    public ResponseEntity<List<GalleryImage>> getAllImages() {
        return ResponseEntity.ok(galleryService.getAllImagesForAdmin());
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<GalleryImage> upload(
            @RequestParam("file") MultipartFile file,
            @RequestParam("title") String title,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "category", required = false) String category) throws IOException {

        GalleryImage uploaded = galleryService.uploadImage(file, title, description, category);
        return ResponseEntity.ok(uploaded);
    }

    @PutMapping("/{id}")
    public ResponseEntity<GalleryImage> update(
            @PathVariable Long id,
            @RequestBody GalleryAdminRequests.UpdateImageRequest request) {
        return ResponseEntity.ok(galleryService.updateImage(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        galleryService.deleteImage(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/reorder")
    public ResponseEntity<Void> reorder(@RequestBody GalleryAdminRequests.ReorderRequest request) {
        galleryService.reorderImages(request);
        return ResponseEntity.ok().build();
    }
}
