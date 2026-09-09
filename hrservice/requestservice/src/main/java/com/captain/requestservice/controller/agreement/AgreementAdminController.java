package com.captain.requestservice.controller.agreement;

import com.captain.requestservice.dto.agreement.AgreementDtos.*;
import com.captain.requestservice.service.agreement.AgreementAdminService;
import com.captain.requestservice.security.agreement.RequiresAgreementPermission;
import com.captain.requestservice.enums.PayrollPermissionCode;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/agreements")
@RequiredArgsConstructor
public class AgreementAdminController {

    private final AgreementAdminService adminService;

    // --- Templates ---
    @PostMapping("/templates")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_TEMPLATE_CREATE)
    public ResponseEntity<TemplateResponse> createTemplate(@RequestBody TemplateRequest request) {
        return ResponseEntity.ok(adminService.createTemplate(request, getCurrentUserId()));
    }

    @PutMapping("/templates/{id}")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_TEMPLATE_EDIT)
    public ResponseEntity<TemplateResponse> updateTemplate(@PathVariable Long id, @RequestBody TemplateRequest request) {
        return ResponseEntity.ok(adminService.updateTemplate(id, request));
    }

    @GetMapping("/templates")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_VIEW)
    public ResponseEntity<List<TemplateResponse>> getAllTemplates() {
        return ResponseEntity.ok(adminService.getAllTemplates());
    }

    @GetMapping("/templates/{id}")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_VIEW)
    public ResponseEntity<TemplateResponse> getTemplateById(@PathVariable Long id) {
        return ResponseEntity.ok(adminService.getTemplateById(id));
    }

    @GetMapping("/templates/{id}/configuration")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_VIEW)
    public ResponseEntity<TemplateConfigurationResponse> getTemplateConfiguration(@PathVariable Long id) {
        return ResponseEntity.ok(adminService.getTemplateConfiguration(id));
    }

    @GetMapping("/list")
    @RequiresAgreementPermission({
            PayrollPermissionCode.AGREEMENT_VIEW,
            PayrollPermissionCode.AGREEMENT_EDIT_USER_SECTION,
            PayrollPermissionCode.AGREEMENT_EDIT_ADMIN_SECTION,
            PayrollPermissionCode.AGREEMENT_EDIT_CEO_SECTION
    })
    public ResponseEntity<List<AgreementListResponse>> getAllAgreements() {
        return ResponseEntity.ok(adminService.getAllAgreements(getCurrentUserId()));
    }

    @DeleteMapping("/templates/{id}/archive")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_TEMPLATE_EDIT)
    public ResponseEntity<Void> archiveTemplate(@PathVariable Long id) {
        adminService.archiveTemplate(id);
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/templates/{id}")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_TEMPLATE_EDIT)
    public ResponseEntity<Void> deleteTemplate(@PathVariable Long id) {
        adminService.deleteTemplate(id);
        return ResponseEntity.ok().build();
    }
    
    @PostMapping(value = "/templates/{id}/docx", consumes = "multipart/form-data")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_TEMPLATE_UPLOAD)
    public ResponseEntity<DocxUploadResponse> uploadTemplateDocx(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(adminService.uploadTemplateDocx(id, file, getCurrentUserId()));
    }

    @GetMapping("/templates/{id}/docx")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_VIEW)
    public ResponseEntity<Resource> downloadTemplateDocx(@PathVariable Long id) {
        Resource resource = adminService.downloadTemplateDocx(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.wordprocessingml.document"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + resource.getFilename() + "\"")
                .body(resource);
    }

    @PostMapping(value = "/templates/{id}/image", consumes = "multipart/form-data")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_TEMPLATE_EDIT)
    public ResponseEntity<ImageUploadResponse> uploadTemplateImage(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(adminService.uploadTemplateImage(id, file));
    }

    @GetMapping("/templates/{id}/image")
    public ResponseEntity<Resource> getTemplateImage(@PathVariable Long id) {
        Resource resource = adminService.getTemplateImage(id);
        
        // Determine content type based on extension, or default to generic image
        String contentType = "image/jpeg";
        if (resource.getFilename() != null) {
            if (resource.getFilename().toLowerCase().endsWith(".png")) contentType = "image/png";
            else if (resource.getFilename().toLowerCase().endsWith(".gif")) contentType = "image/gif";
            else if (resource.getFilename().toLowerCase().endsWith(".webp")) contentType = "image/webp";
            else if (resource.getFilename().toLowerCase().endsWith(".svg")) contentType = "image/svg+xml";
        }
        
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(contentType))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + resource.getFilename() + "\"")
                .body(resource);
    }

    // --- Sections ---
    @PostMapping("/sections")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_SECTION_MANAGE)
    public ResponseEntity<SectionResponse> createSection(@RequestBody SectionRequest request) {
        return ResponseEntity.ok(adminService.createSection(request));
    }

    @GetMapping("/templates/{templateId}/sections")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_SECTION_MANAGE)
    public ResponseEntity<List<SectionResponse>> getTemplateSections(@PathVariable Long templateId) {
        return ResponseEntity.ok(adminService.getTemplateSections(templateId));
    }

    @PutMapping("/sections/{id}")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_SECTION_MANAGE)
    public ResponseEntity<SectionResponse> updateSection(@PathVariable Long id, @RequestBody SectionRequest request) {
        return ResponseEntity.ok(adminService.updateSection(id, request));
    }

    @GetMapping("/sections")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_VIEW)
    public ResponseEntity<List<SectionResponse>> getAllSections() {
        return ResponseEntity.ok(adminService.getAllSections());
    }

    @DeleteMapping("/sections/{id}")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_SECTION_MANAGE)
    public ResponseEntity<Void> deleteSection(@PathVariable Long id) {
        adminService.deleteSection(id);
        return ResponseEntity.ok().build();
    }

    // --- Placeholders ---
    @PostMapping("/placeholders")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_PLACEHOLDER_MANAGE)
    public ResponseEntity<PlaceholderResponse> createPlaceholder(@RequestBody PlaceholderRequest request) {
        return ResponseEntity.ok(adminService.createPlaceholder(request));
    }

    @PutMapping("/placeholders/{id}")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_PLACEHOLDER_MANAGE)
    public ResponseEntity<PlaceholderResponse> updatePlaceholder(@PathVariable Long id, @RequestBody PlaceholderRequest request) {
        return ResponseEntity.ok(adminService.updatePlaceholder(id, request));
    }

    @GetMapping("/placeholders")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_VIEW)
    public ResponseEntity<List<PlaceholderResponse>> getAllPlaceholders() {
        return ResponseEntity.ok(adminService.getAllPlaceholders());
    }

    @GetMapping("/templates/{templateId}/placeholders")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_VIEW)
    public ResponseEntity<List<PlaceholderResponse>> getPlaceholdersByTemplate(@PathVariable Long templateId) {
        return ResponseEntity.ok(adminService.getPlaceholdersByTemplate(templateId));
    }

    @GetMapping("/sections/{sectionId}/placeholders")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_VIEW)
    public ResponseEntity<List<PlaceholderResponse>> getPlaceholdersBySection(@PathVariable Long sectionId) {
        return ResponseEntity.ok(adminService.getPlaceholdersBySection(sectionId));
    }

    @DeleteMapping("/placeholders/{id}/deactivate")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_PLACEHOLDER_MANAGE)
    public ResponseEntity<Void> deactivatePlaceholder(@PathVariable Long id) {
        adminService.deactivatePlaceholder(id);
        return ResponseEntity.ok().build();
    }

    // --- Workflows ---
    @PostMapping("/workflows")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_WORKFLOW_MANAGE)
    public ResponseEntity<WorkflowResponse> createWorkflow(@RequestBody WorkflowRequest request) {
        return ResponseEntity.ok(adminService.createWorkflow(request));
    }

    @PutMapping("/workflows/{id}")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_WORKFLOW_MANAGE)
    public ResponseEntity<WorkflowResponse> updateWorkflow(@PathVariable Long id, @RequestBody WorkflowRequest request) {
        return ResponseEntity.ok(adminService.updateWorkflow(id, request));
    }

    @GetMapping("/workflows")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_VIEW)
    public ResponseEntity<List<WorkflowResponse>> getAllWorkflows() {
        return ResponseEntity.ok(adminService.getAllWorkflows());
    }

    @GetMapping("/workflows/{id}")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_VIEW)
    public ResponseEntity<WorkflowResponse> getWorkflowById(@PathVariable Long id) {
        return ResponseEntity.ok(adminService.getWorkflowById(id));
    }

    @DeleteMapping("/{id}")
    @RequiresAgreementPermission(PayrollPermissionCode.AGREEMENT_DELETE)
    public ResponseEntity<Void> deleteAgreement(@PathVariable Long id) {
        adminService.deleteAgreement(id, getCurrentUserId());
        return ResponseEntity.ok().build();
    }



    private Long getCurrentUserId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getDetails() instanceof Map) {
            Map<?, ?> details = (Map<?, ?>) authentication.getDetails();
            Object userIdObj = details.get("userId");
            if (userIdObj instanceof Number) {
                return ((Number) userIdObj).longValue();
            }
            if (userIdObj instanceof String) {
                return Long.valueOf((String) userIdObj);
            }
        }

        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User ID not found in token");
    }
}
