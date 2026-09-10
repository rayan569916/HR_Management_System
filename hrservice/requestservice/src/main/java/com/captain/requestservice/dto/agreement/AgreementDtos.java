package com.captain.requestservice.dto.agreement;

import lombok.Data;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

public class AgreementDtos {
    
    @Data
    public static class TemplateRequest {
        private String name;
        private String description;
        private String category;
        private boolean active;
        private Long workflowId;
    }

    @Data
    public static class TemplateResponse {
        private Long id;
        private String name;
        private String description;
        private String category;
        private boolean active;
        private Long createdBy;
        private LocalDateTime createdDate;
        private Long currentVersionId;
        private String imageUrl;
        private Long workflowId;
        private String workflowName;
        private Integer fieldCount;
        private Integer sectionCount;
        private Integer workflowStageCount;
    }

    @Data
    public static class TemplateConfigurationResponse {
        private TemplateResponse template;
        private List<PlaceholderResponse> fields;
        private List<SectionResponse> sections;
        private WorkflowResponse workflow;
    }

    @Data
    public static class AgreementListResponse {
        private Long id;
        private String templateName;
        private String status;
        private String currentStage;
        private String currentPermission;
        private Long createdBy;
        private String createdByName;
        private LocalDateTime createdDate;
        private boolean canOpen;
        private boolean canDownload;
    }

    @Data
    public static class CreateAgreementRequest {
        private Long templateVersionId;
    }

    @Data
    public static class AgreementInstanceResponse {
        private Long id;
        private String templateName;
        private String status;
        private String currentStage;
        private String currentPermission;
        private boolean canSubmit;
        private boolean canApprove;
        private boolean canDownload;
        private String primaryActionLabel;
        private List<AgreementFillSectionResponse> sections;
    }

    @Data
    public static class AgreementFillSectionResponse {
        private Long id;
        private String name;
        private String description;
        private String permissionRequired;
        private boolean canEdit;
        private List<AgreementFillPlaceholderResponse> placeholders;
    }

    @Data
    public static class AgreementFillPlaceholderResponse {
        private Long id;
        private String name;
        private String displayName;
        private String dataType;
        /** TEXT | NUMBER | DATE | EMAIL | BOOLEAN | LOOKUP | CURRENCY | FILE_UPLOAD | SIGNATURE_PAD */
        private String inputType;
        /** Populated when inputType=LOOKUP */
        private String lookupGroupCode;
        private boolean required;
        private String permissionRequired;
        private String value;
        private boolean canEdit;
    }

    @Data
    public static class SectionRequest {
        private String name;
        private String description;
        private Integer displayOrder;
        private boolean visible;
        private boolean editable;
        private String permissionRequired;
        private Long templateId;
    }

    @Data
    public static class SectionResponse {
        private Long id;
        private String name;
        private String description;
        private Integer displayOrder;
        private boolean visible;
        private boolean editable;
        private String permissionRequired;
        private Long templateId;
    }

    @Data
    public static class PlaceholderRequest {
        private String name;
        private String displayName;
        private String description;
        private String dataType;
        /** TEXT | NUMBER | DATE | EMAIL | BOOLEAN | LOOKUP | CURRENCY | FILE_UPLOAD | SIGNATURE_PAD */
        private String inputType;
        /** Code of AgreementLookupGroup when inputType=LOOKUP */
        private String lookupGroupCode;
        private boolean required;
        private String permissionRequired;
        private java.util.List<Long> sectionIds;
        private Long templateId;
        private Integer displayOrder;
        private boolean active;
        private String validationRules;
    }

    @Data
    public static class PlaceholderResponse {
        private Long id;
        private String name;
        private String displayName;
        private String description;
        private String dataType;
        private String inputType;
        private String lookupGroupCode;
        private boolean required;
        private String permissionRequired;
        private java.util.List<Long> sectionIds;
        private java.util.List<String> sectionNames;
        private java.util.List<SectionResponse> sections;
        private Long templateId;
        private String templateName;
        private Integer displayOrder;
        private boolean active;
        private String validationRules;
    }

    @Data
    public static class WorkflowRequest {
        private String name;
        private String description;
        private boolean active;
        private List<WorkflowStageRequest> stages;
    }

    @Data
    public static class WorkflowStageRequest {
        private String name;
        private Integer stageOrder;
        private String permissionRequired;
        private boolean canReturn;
        private boolean canApprove;
        private boolean canReject;
    }

    @Data
    public static class WorkflowResponse {
        private Long id;
        private String name;
        private String description;
        private boolean active;
        private List<WorkflowStageResponse> stages;
    }

    @Data
    public static class WorkflowStageResponse {
        private Long id;
        private String name;
        private Integer stageOrder;
        private String permissionRequired;
        private boolean canReturn;
        private boolean canApprove;
        private boolean canReject;
    }
    
    @Data
    public static class DocxUploadResponse {
        private Long templateVersionId;
        private Set<String> newPlaceholders;
        private Set<String> existingPlaceholders;
        private Set<String> removedPlaceholders;
        private String message;
    }

    @Data
    public static class ImageUploadResponse {
        private String imageUrl;
        private String message;
    }

    // ---- Lookup DTOs ----

    @Data
    public static class LookupGroupRequest {
        private String code;
        private String name;
        private String description;
        private boolean active;
    }

    @Data
    public static class LookupGroupResponse {
        private Long id;
        private String code;
        private String name;
        private String description;
        private boolean active;
        private List<LookupValueResponse> values;
    }

    @Data
    public static class LookupValueRequest {
        private String value;
        private String label;
        private Integer displayOrder;
        private boolean active;
    }

    @Data
    public static class LookupValueResponse {
        private Long id;
        private String value;
        private String label;
        private Integer displayOrder;
        private boolean active;
    }

    @Data
    public static class CategoryResponse {
        private Long id;
        private String name;
        private String code;
        private Integer displayOrder;
        private String description;
        private Boolean active;
    }

    // ---- Category Access (per-user agreement-creation rights) ----

    @Data
    public static class CategoryAccessRequest {
        /** The user ID to grant/revoke access for. */
        private Long userId;
        /** The category ID to grant/revoke access to. */
        private Long categoryId;
    }

    @Data
    public static class CategoryAccessResponse {
        private Long id;
        private Long userId;
        private String userName;
        private String userEmail;
        private Long categoryId;
        private String categoryName;
        private String categoryCode;
        private Long grantedBy;
        private java.time.LocalDateTime grantedAt;
    }
}
