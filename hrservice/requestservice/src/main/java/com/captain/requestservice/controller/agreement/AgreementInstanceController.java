package com.captain.requestservice.controller.agreement;

import com.captain.requestservice.service.agreement.AgreementInstanceService;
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
    public ResponseEntity<java.util.List<TemplateResponse>> getAvailableTemplates() {
        return ResponseEntity.ok(instanceService.getAvailableTemplates(extractRequiredUserId()));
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
