package com.captain.requestservice.service;

import com.captain.requestservice.dto.GalleryAdminRequests;
import com.captain.requestservice.dto.GalleryResponseDto;
import com.captain.requestservice.entity.GalleryImage;
import com.captain.requestservice.entity.GalleryMeta;
import com.captain.requestservice.repository.GalleryImageRepository;
import com.captain.requestservice.repository.GalleryMetaRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class GalleryService {

    private final GalleryImageRepository imageRepository;
    private final GalleryMetaRepository metaRepository;
    private final ImageStorageService storageService;

    public Long getCurrentVersion() {
        return metaRepository.findById(1)
                .map(GalleryMeta::getVersion)
                .orElse(1L);
    }

    @Transactional(readOnly = true)
    public GalleryResponseDto getPublicGallery() {
        Long version = getCurrentVersion();
        List<GalleryImage> images = imageRepository.findByIsActiveTrueOrderByDisplayOrderAsc();

        List<GalleryResponseDto.GalleryImageItemDto> items = images.stream().map(img ->
                GalleryResponseDto.GalleryImageItemDto.builder()
                        .id(img.getId())
                        .title(img.getTitle())
                        .description(img.getDescription())
                        .category(img.getCategory())
                        .url(img.getPublicUrl())
                        .thumbnailUrl(img.getThumbnailUrl())
                        .width(img.getWidth())
                        .height(img.getHeight())
                        .order(img.getDisplayOrder())
                        .build()
        ).collect(Collectors.toList());

        return GalleryResponseDto.builder()
                .version(version)
                .images(items)
                .build();
    }

    @Transactional(readOnly = true)
    public List<GalleryImage> getAllImagesForAdmin() {
        return imageRepository.findAllByOrderByDisplayOrderAsc();
    }

    @Transactional
    public GalleryImage uploadImage(MultipartFile file, String title, String description, String category) throws IOException {
        ImageStorageService.StoredImageInfo stored = storageService.storeAndProcess(file);
        Integer nextOrder = imageRepository.findMaxDisplayOrder() + 1;

        GalleryImage image = GalleryImage.builder()
                .title(title)
                .description(description)
                .category(category != null ? category : "general")
                .fileName(stored.fileName())
                .publicUrl(stored.publicUrl())
                .thumbnailUrl(stored.thumbnailUrl())
                .width(stored.width())
                .height(stored.height())
                .fileSize(stored.size())
                .displayOrder(nextOrder)
                .isActive(true)
                .createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now())
                .build();

        GalleryImage saved = imageRepository.save(image);
        metaRepository.incrementVersion();
        return saved;
    }

    @Transactional
    public GalleryImage updateImage(Long id, GalleryAdminRequests.UpdateImageRequest req) {
        GalleryImage image = imageRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Image not found with id: " + id));

        if (req.getTitle() != null) image.setTitle(req.getTitle());
        if (req.getDescription() != null) image.setDescription(req.getDescription());
        if (req.getCategory() != null) image.setCategory(req.getCategory());
        if (req.getIsActive() != null) image.setIsActive(req.getIsActive());
        image.setUpdatedAt(LocalDateTime.now());

        GalleryImage saved = imageRepository.save(image);
        metaRepository.incrementVersion();
        return saved;
    }

    @Transactional
    public void deleteImage(Long id) {
        GalleryImage image = imageRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Image not found with id: " + id));

        storageService.deleteFile(image.getFileName());
        imageRepository.delete(image);
        metaRepository.incrementVersion();
    }

    @Transactional
    public void reorderImages(GalleryAdminRequests.ReorderRequest request) {
        if (request.getItems() == null || request.getItems().isEmpty()) return;

        Map<Long, Integer> orderMap = request.getItems().stream()
                .collect(Collectors.toMap(GalleryAdminRequests.ReorderItem::getId, GalleryAdminRequests.ReorderItem::getOrder));

        List<GalleryImage> images = imageRepository.findAllById(orderMap.keySet());
        for (GalleryImage img : images) {
            img.setDisplayOrder(orderMap.get(img.getId()));
            img.setUpdatedAt(LocalDateTime.now());
        }
        imageRepository.saveAll(images);
        metaRepository.incrementVersion();
    }
}
