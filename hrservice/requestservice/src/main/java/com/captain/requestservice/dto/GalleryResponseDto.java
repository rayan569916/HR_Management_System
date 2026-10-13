package com.captain.requestservice.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GalleryResponseDto {
    private Long version;
    private List<GalleryImageItemDto> images;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GalleryImageItemDto {
        private Long id;
        private String title;
        private String description;
        private String category;
        private String url;
        private String thumbnailUrl;
        private Integer width;
        private Integer height;
        private Integer order;
    }
}
