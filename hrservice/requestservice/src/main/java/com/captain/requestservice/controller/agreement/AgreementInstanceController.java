package com.captain.requestservice.controller.agreement;

import com.captain.requestservice.service.agreement.AgreementInstanceService;

import java.util.List;


import com.captain.requestservice.dto.agreement.AgreementDtos.*;
import com.captain.requestservice.entity.agreement.Agreement;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.util.Map;

@RestController
@RequestMapping("/agreements")
@RequiredArgsConstructor
public class AgreementInstanceController {

    private final AgreementInstanceService instanceService;

    @GetMapping("/templates/available")
    public ResponseEntity<java.util.List<TemplateResponse>> getAvailableTemplates(
            @RequestParam(required = false) String category) {
        return ResponseEntity.ok(instanceService.getAvailableTemplates(extractRequiredUserId(), category));
    }
     

    


    @PostMapping
    public ResponseEntity<AgreementListResponse> createAgreement(@RequestBody CreateAgreementRequest request) {
        Long userId = extractRequiredUserId();
        Agreement agreement = instanceService.createAgreementInstance(request.getTemplateVersionId(), userId);
        AgreementListResponse response = new AgreementListResponse();
        response.setId(agreement.getId());
        response.setTemplateName(agreement.getTemplateVersion().getTemplate().getName());
        response.setStatus(agreement.getStatus());
        response.setCurrentStage(agreement.getCurrentStage() != null ? agreement.getCurrentStage().getName() : null);
        response.setCreatedBy(agreement.getCreatedBy());
        response.setCreatedDate(agreement.getCreatedDate());
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{agreementId}")
    public ResponseEntity<AgreementInstanceResponse> getAgreement(@PathVariable Long agreementId) {
        return ResponseEntity.ok(instanceService.getAgreementInstance(agreementId, extractRequiredUserId()));
    }

    @PutMapping("/{agreementId}/sections/{sectionId}")
    public ResponseEntity<Void> updateAgreementSection(
            @PathVariable Long agreementId,
            @PathVariable Long sectionId,
            @RequestBody Map<String, String> fieldValues) {
        
        Long userId = extractRequiredUserId();
        
        instanceService.updateAgreementSection(agreementId, sectionId, fieldValues, userId);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/{agreementId}/submit")
    public ResponseEntity<Void> submitAgreement(@PathVariable Long agreementId) {
        Long userId = extractRequiredUserId();
        instanceService.submitAgreement(agreementId, userId);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/{agreementId}/approve")
    public ResponseEntity<Void> approveAgreement(@PathVariable Long agreementId, @RequestBody(required = false) Map<String, String> payload) {
        Long userId = extractRequiredUserId();
        String comments = payload != null ? payload.get("comments") : null;
        instanceService.approveAgreement(agreementId, userId, comments);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/{agreementId}/download")
    public ResponseEntity<Resource> downloadAgreement(@PathVariable Long agreementId) {
        Resource resource = instanceService.downloadFinalDocument(agreementId, extractRequiredUserId());
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.wordprocessingml.document"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + resource.getFilename() + "\"")
                .body(resource);
    }

    @GetMapping("/{agreementId}/pdf")
    public ResponseEntity<Resource> downloadAgreementPdf(@PathVariable Long agreementId) {
        Resource resource = instanceService.downloadFinalDocumentPdf(agreementId, extractRequiredUserId());
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + resource.getFilename() + "\"")
                .body(resource);
    }

    @PutMapping("/{agreementId}/reject")
    public ResponseEntity<Void> rejectAgreement(@PathVariable Long agreementId, @RequestBody(required = false) Map<String, String> payload) {
        Long userId = extractRequiredUserId();
        String comments = payload != null ? payload.get("comments") : null;
        instanceService.rejectAgreement(agreementId, userId, comments);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/{agreementId}/return")
    public ResponseEntity<Void> returnAgreement(@PathVariable Long agreementId, @RequestBody(required = false) Map<String, String> payload) {
        Long userId = extractRequiredUserId();
        String comments = payload != null ? payload.get("comments") : null;
        instanceService.returnAgreement(agreementId, userId, comments);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/categories")
    public ResponseEntity<List<CategoryResponse>> getCategories() {
        return ResponseEntity.ok(instanceService.getCategories());
    }

    @PostMapping("/categories")
    public ResponseEntity<String> createCategory(@RequestBody CategoryResponse request) {
        return ResponseEntity.ok(instanceService.createCategory(request, extractRequiredUserId()));
    }

    @PutMapping("/categories/{categoryId}")
    public ResponseEntity<String> updateCategory(@PathVariable Long categoryId, @RequestBody CategoryResponse request) {
        return ResponseEntity.ok(instanceService.updateCategory(categoryId, request, extractRequiredUserId()));
    }

    @GetMapping("/categories/{categoryId}")
    public ResponseEntity<CategoryResponse> getCategory(@PathVariable Long categoryId) {
        return ResponseEntity.ok(instanceService.getCategory(categoryId));
    }

    @DeleteMapping("/categories/{categoryId}")
    public ResponseEntity<Void> deleteCategory(@PathVariable Long categoryId) {
        instanceService.deleteCategory(categoryId, extractRequiredUserId());
        return ResponseEntity.ok().build();
    }

    @PutMapping("/categories/{categoryId}/deactivate")
    public ResponseEntity<String> deactivateCategory(@PathVariable Long categoryId) {
        return ResponseEntity.ok(instanceService.deactivateCategory(categoryId, extractRequiredUserId()));
    }

    @PutMapping("/categories/{categoryId}/activate")
    public ResponseEntity<String> activateCategory(@PathVariable Long categoryId) {
        return ResponseEntity.ok(instanceService.activateCategory(categoryId, extractRequiredUserId()));
    }

    // ---- Category Access (per-user creation rights) ----

    @PostMapping("/categories/access/grant")
    public ResponseEntity<CategoryAccessResponse> grantCategoryAccess(@RequestBody CategoryAccessRequest request) {
        return ResponseEntity.ok(instanceService.grantCategoryAccess(request, extractRequiredUserId()));
    }

    @DeleteMapping("/categories/{categoryId}/access/{userId}")
    public ResponseEntity<Void> revokeCategoryAccess(@PathVariable Long categoryId, @PathVariable Long userId) {
        instanceService.revokeCategoryAccess(userId, categoryId, extractRequiredUserId());
        return ResponseEntity.ok().build();
    }

    @GetMapping("/categories/{categoryId}/access")
    public ResponseEntity<List<CategoryAccessResponse>> getCategoryAccess(@PathVariable Long categoryId) {
        return ResponseEntity.ok(instanceService.getCategoryAccessForCategory(categoryId));
    }

    @GetMapping("/categories/access/user/{userId}")
    public ResponseEntity<List<CategoryAccessResponse>> getUserCategoryAccess(@PathVariable Long userId) {
        return ResponseEntity.ok(instanceService.getCategoryAccessForUser(userId));
    }

    @GetMapping("/categories/access/all")
    public ResponseEntity<List<CategoryAccessResponse>> getAllCategoryAccess() {
        return ResponseEntity.ok(instanceService.getAllCategoryAccess());
    }

    @GetMapping("/categories/access/me")
    public ResponseEntity<List<Long>> getMyCategoryAccess() {
        return ResponseEntity.ok(instanceService.getMyAccessibleCategoryIds(extractRequiredUserId()));
    }

    @GetMapping("agreement/access/me")
    public ResponseEntity<List<Long>> getMyAgreementAccess() {
        return ResponseEntity.ok(instanceService.getMyAccessibleAgreementIds(extractRequiredUserId()));
    }

    @DeleteMapping("/{agreementId}/discard")
    public ResponseEntity<Void> discardAgreement(@PathVariable Long agreementId) {
        instanceService.discardAgreement(agreementId, extractUserId());
        return ResponseEntity.ok().build();
    }

    private Long extractUserId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getDetails() instanceof Map) {
            Map<?, ?> details = (Map<?, ?>) authentication.getDetails();
            if (details.containsKey("userId")) {
                Object userIdObj = details.get("userId");
                if (userIdObj instanceof Number) {
                    return ((Number) userIdObj).longValue();
                } else if (userIdObj instanceof String) {
                    return Long.valueOf((String) userIdObj);
                }
            }
        }
        return null;
    }

    private Long extractRequiredUserId() {
        Long userId = extractUserId();
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not authenticated");
        }
        return userId;
    }
}
