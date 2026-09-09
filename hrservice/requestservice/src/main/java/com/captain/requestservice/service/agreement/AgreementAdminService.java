package com.captain.requestservice.service.agreement;

import com.captain.requestservice.dto.agreement.AgreementDtos.*;
import java.util.List;

public interface AgreementAdminService {
    
    // Templates
    TemplateResponse createTemplate(TemplateRequest request, Long userId);
    TemplateResponse updateTemplate(Long id, TemplateRequest request);
    List<TemplateResponse> getAllTemplates();
    TemplateResponse getTemplateById(Long id);
    TemplateConfigurationResponse getTemplateConfiguration(Long id);
    void archiveTemplate(Long id);
    void deleteTemplate(Long id);
    com.captain.requestservice.dto.agreement.AgreementDtos.DocxUploadResponse uploadTemplateDocx(Long templateId, org.springframework.web.multipart.MultipartFile file, Long userId);
    org.springframework.core.io.Resource downloadTemplateDocx(Long templateId);
    com.captain.requestservice.dto.agreement.AgreementDtos.ImageUploadResponse uploadTemplateImage(Long templateId, org.springframework.web.multipart.MultipartFile file);
    org.springframework.core.io.Resource getTemplateImage(Long templateId);
    List<AgreementListResponse> getAllAgreements(Long userId);
    
    // Sections
    SectionResponse createSection(SectionRequest request);
    SectionResponse updateSection(Long id, SectionRequest request);
    List<SectionResponse> getAllSections();
    List<SectionResponse> getTemplateSections(Long templateId);
    void deleteSection(Long id);

    // Placeholders
    PlaceholderResponse createPlaceholder(PlaceholderRequest request);
    PlaceholderResponse updatePlaceholder(Long id, PlaceholderRequest request);
    List<PlaceholderResponse> getAllPlaceholders();
    List<PlaceholderResponse> getPlaceholdersByTemplate(Long templateId);
    List<PlaceholderResponse> getPlaceholdersBySection(Long sectionId);
    void deactivatePlaceholder(Long id);

    // Workflows
    WorkflowResponse createWorkflow(WorkflowRequest request);
    WorkflowResponse updateWorkflow(Long id, WorkflowRequest request);
    List<WorkflowResponse> getAllWorkflows();
    WorkflowResponse getWorkflowById(Long id);

    void deleteAgreement(Long agreementId, Long userId);
}
