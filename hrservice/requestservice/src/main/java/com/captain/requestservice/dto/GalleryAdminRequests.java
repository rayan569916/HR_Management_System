package com.captain.requestservice.dto;

import lombok.Data;
import java.util.List;

public class GalleryAdminRequests {

    @Data
    public static class UpdateImageRequest {
        private String title;
        private String description;
        private String category;
        private Boolean isActive;
    }

    @Data
    public static class ReorderItem {
        private Long id;
        private Integer order;
    }

    @Data
    public static class ReorderRequest {
        private List<ReorderItem> items;
    }
}
