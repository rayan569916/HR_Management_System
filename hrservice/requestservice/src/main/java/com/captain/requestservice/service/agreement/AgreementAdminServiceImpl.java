package com.captain.requestservice.service.agreement;

import com.captain.requestservice.dto.agreement.AgreementDtos.*;
import com.captain.requestservice.entity.agreement.*;
import com.captain.requestservice.enums.PayrollPermissionCode;
import com.captain.requestservice.repository.UserPermissionRepository;
import com.captain.requestservice.repository.UserRepository;
import com.captain.requestservice.entity.User;
import com.captain.requestservice.repository.agreement.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AgreementAdminServiceImpl implements AgreementAdminService {

    private final AgreementTemplateRepository templateRepository;
    private final AgreementTemplateVersionRepository versionRepository;
    private final AgreementSectionRepository sectionRepository;
    private final AgreementPlaceholderRepository placeholderRepository;
    private final AgreementWorkflowRepository workflowRepository;
    private final DocxParserService docxParserService;
    private final AgreementRepository agreementRepository;
    private final UserPermissionRepository userPermissionRepository;
    private final UserRepository userRepository;
    private final AgreementFieldValueRepository fieldValueRepository;
    private final AgreementAuditRepository auditRepository;
    private final AgreementSectionDataRepository sectionDataRepository;

    @Override
    @Transactional
    public TemplateResponse createTemplate(TemplateRequest request, Long userId) {
        AgreementTemplate template = new AgreementTemplate();
        template.setName(request.getName());
        template.setDescription(request.getDescription());
        template.setCategory(request.getCategory());
        template.setActive(request.isActive());
        template.setCreatedBy(userId);
        applyWorkflow(template, request.getWorkflowId());

        template = templateRepository.save(template);
        return mapToTemplateResponse(template);
    }

    @Override
    @Transactional
    public TemplateResponse updateTemplate(Long id, TemplateRequest request) {
        AgreementTemplate template = templateRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Template not found"));
        template.setName(request.getName());
        template.setDescription(request.getDescription());
        template.setCategory(request.getCategory());
        template.setActive(request.isActive());
        applyWorkflow(template, request.getWorkflowId());

        template = templateRepository.save(template);
        return mapToTemplateResponse(template);
    }

    @Override
    @Transactional(readOnly = true)
    public List<TemplateResponse> getAllTemplates() {
        return templateRepository.findAll().stream().map(this::mapToTemplateResponse).collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public TemplateResponse getTemplateById(Long id) {
        return templateRepository.findById(id).map(this::mapToTemplateResponse)
                .orElseThrow(() -> new RuntimeException("Template not found"));
    }

    @Override
    @Transactional(readOnly = true)
    public TemplateConfigurationResponse getTemplateConfiguration(Long id) {
        TemplateConfigurationResponse response = new TemplateConfigurationResponse();
        response.setTemplate(getTemplateById(id));
        response.setFields(getPlaceholdersByTemplate(id));
        response.setSections(getTemplateSections(id));
        if (response.getTemplate().getWorkflowId() != null) {
            response.setWorkflow(getWorkflowById(response.getTemplate().getWorkflowId()));
        }
        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public List<AgreementListResponse> getAllAgreements(Long userId) {
        boolean hasAdminAccess = userPermissionRepository.existsByUserIdAndPermissionCode(userId,
                PayrollPermissionCode.AGREEMENT_EDIT_ADMIN_SECTION)
                || userPermissionRepository.existsByUserIdAndPermissionCode(userId,
                        PayrollPermissionCode.AGREEMENT_EDIT_CEO_SECTION);
        List<Agreement> agreements;
        if (hasAdminAccess) {
            agreements = agreementRepository.findAllByOrderByIdDesc();
        } else {
            agreements = agreementRepository.findByCreatedByOrderByIdDesc(userId);
        }

        Set<Long> createdByUserIds = agreements.stream()
                .map(Agreement::getCreatedBy)
                .collect(Collectors.toSet());
        Map<Long, String> createdByUserNames = userRepository.findByIdIn(createdByUserIds).stream()
                .collect(Collectors.toMap(User::getId, User::getFullName));

        return agreements.stream()
                .map(agreement -> {
                    AgreementListResponse response = mapToAgreementListResponse(agreement, userId);

                    response.setCreatedByName(
                            createdByUserNames.get(agreement.getCreatedBy()));

                    return response;
                })
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public void archiveTemplate(Long id) {
        AgreementTemplate template = templateRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Template not found"));
        template.setActive(false);
        templateRepository.save(template);
    }

    @Override
    @Transactional
    public void deleteTemplate(Long id) {
        AgreementTemplate template = templateRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Template not found"));

        if (agreementRepository.existsByTemplateVersion_Template_Id(id)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot delete a template that is used by existing agreements. Archive it instead.");
        }

        List<AgreementPlaceholder> placeholders = placeholderRepository.findByTemplateId(id);
        for (AgreementPlaceholder placeholder : placeholders) {
            placeholder.getSections().clear();
        }
        placeholderRepository.saveAll(placeholders);
        placeholderRepository.deleteAll(placeholders);

        sectionRepository.deleteByTemplateId(id);

        template.setWorkflow(null);
        template.setCurrentVersion(null);
        templateRepository.saveAndFlush(template);

        versionRepository.deleteByTemplateId(id);
        templateRepository.delete(template);
    }

    @Override
    @Transactional
    public DocxUploadResponse uploadTemplateDocx(Long templateId, MultipartFile file, Long userId) {
        AgreementTemplate template = templateRepository.findById(templateId)
                .orElseThrow(() -> new RuntimeException("Template not found"));

        String uploadDir = "uploads/agreements/templates/";
        try {
            Files.createDirectories(Paths.get(uploadDir));
        } catch (IOException e) {
            throw new RuntimeException("Could not create upload directory", e);
        }

        String filename = UUID.randomUUID().toString() + "_" + file.getOriginalFilename();
        Path targetPath = Paths.get(uploadDir).resolve(filename);
        try {
            Files.copy(file.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new RuntimeException("Failed to store file", e);
        }

        Set<String> parsedPlaceholders = docxParserService.extractPlaceholders(file);

        // Scope all placeholders to this specific template to avoid conflicts
        List<AgreementPlaceholder> existingForTemplate = placeholderRepository.findByTemplateId(templateId);
        Map<String, AgreementPlaceholder> existingByName = existingForTemplate.stream()
                .collect(java.util.stream.Collectors.toMap(AgreementPlaceholder::getName, p -> p));

        Set<String> newPlaceholders = new HashSet<>();
        Set<String> reusedPlaceholders = new HashSet<>();

        for (String parsed : parsedPlaceholders) {
            if (existingByName.containsKey(parsed)) {
                // Placeholder already exists for this template — keep existing config (section,
                // inputType, etc.)
                reusedPlaceholders.add(parsed);
            } else {
                // Create new placeholder scoped to this template
                newPlaceholders.add(parsed);
                AgreementPlaceholder newPlaceholder = new AgreementPlaceholder();
                newPlaceholder.setName(parsed);
                newPlaceholder.setDisplayName(parsed);
                newPlaceholder.setDataType("TEXT");
                newPlaceholder.setInputType("TEXT");
                newPlaceholder.setRequired(false);
                newPlaceholder.setTemplate(template);
                placeholderRepository.save(newPlaceholder);
            }
        }

        // Mark removed placeholders (were in template before but no longer in DOCX) as
        // inactive
        Set<String> removedPlaceholders = new HashSet<>();
        for (Map.Entry<String, AgreementPlaceholder> entry : existingByName.entrySet()) {
            if (!parsedPlaceholders.contains(entry.getKey())) {
                removedPlaceholders.add(entry.getKey());
                entry.getValue().setActive(false);
                placeholderRepository.save(entry.getValue());
            }
        }

        AgreementTemplateVersion version = new AgreementTemplateVersion();
        version.setTemplate(template);
        version.setVersionNumber(
                template.getCurrentVersion() != null ? template.getCurrentVersion().getVersionNumber() + 1 : 1);
        version.setDocxFilePath(targetPath.toString());
        version.setCreatedBy(userId);
        versionRepository.save(version);

        template.setCurrentVersion(version);
        templateRepository.save(template);

        DocxUploadResponse response = new DocxUploadResponse();
        response.setTemplateVersionId(version.getId());
        response.setNewPlaceholders(newPlaceholders);
        response.setExistingPlaceholders(reusedPlaceholders);
        response.setRemovedPlaceholders(removedPlaceholders);
        response.setMessage("DOCX uploaded and parsed successfully.");

        return response;
    }

    @Override
    public org.springframework.core.io.Resource downloadTemplateDocx(Long templateId) {
        AgreementTemplate template = templateRepository.findById(templateId)
                .orElseThrow(() -> new RuntimeException("Template not found"));
        AgreementTemplateVersion currentVersion = template.getCurrentVersion();
        if (currentVersion == null || currentVersion.getDocxFilePath() == null) {
            throw new RuntimeException("No DOCX file found for this template");
        }
        try {
            Path file = Paths.get(currentVersion.getDocxFilePath());
            org.springframework.core.io.Resource resource = new org.springframework.core.io.UrlResource(file.toUri());
            if (resource.exists() || resource.isReadable()) {
                return resource;
            } else {
                throw new RuntimeException("Could not read the file!");
            }
        } catch (java.net.MalformedURLException e) {
            throw new RuntimeException("Error: " + e.getMessage());
        }
    }

    @Override
    @Transactional
    public ImageUploadResponse uploadTemplateImage(Long templateId, MultipartFile file) {
        AgreementTemplate template = templateRepository.findById(templateId)
                .orElseThrow(() -> new RuntimeException("Template not found"));

        String uploadDir = "uploads/agreements/templates/images/";
        try {
            Files.createDirectories(Paths.get(uploadDir));
        } catch (IOException e) {
            throw new RuntimeException("Could not create upload directory", e);
        }

        String filename = UUID.randomUUID().toString() + "_" + file.getOriginalFilename();
        Path targetPath = Paths.get(uploadDir).resolve(filename);
        try {
            Files.copy(file.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new RuntimeException("Failed to store file", e);
        }

        template.setImagePath(targetPath.toString());
        templateRepository.save(template);

        ImageUploadResponse response = new ImageUploadResponse();
        response.setImageUrl("/admin/agreements/templates/" + templateId + "/image");
        response.setMessage("Image uploaded successfully.");
        return response;
    }

    @Override
    public org.springframework.core.io.Resource getTemplateImage(Long templateId) {
        AgreementTemplate template = templateRepository.findById(templateId)
                .orElseThrow(() -> new RuntimeException("Template not found"));
        if (template.getImagePath() == null) {
            throw new RuntimeException("No image found for this template");
        }
        try {
            Path file = Paths.get(template.getImagePath());
            org.springframework.core.io.Resource resource = new org.springframework.core.io.UrlResource(file.toUri());
            if (resource.exists() || resource.isReadable()) {
                return resource;
            } else {
                throw new RuntimeException("Could not read the file!");
            }
        } catch (java.net.MalformedURLException e) {
            throw new RuntimeException("Error: " + e.getMessage());
        }
    }

    // -- Sections --
    @Override
    @Transactional
    public SectionResponse createSection(SectionRequest request) {
        if (request.getTemplateId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "templateId is required");
        }
        AgreementSection section = new AgreementSection();
        updateSectionEntity(section, request);
        section = sectionRepository.save(section);
        return mapToSectionResponse(section);
    }

    @Override
    @Transactional
    public SectionResponse updateSection(Long id, SectionRequest request) {
        AgreementSection section = sectionRepository.findById(id).orElseThrow();
        updateSectionEntity(section, request);
        section = sectionRepository.save(section);
        return mapToSectionResponse(section);
    }

    @Override
    public List<SectionResponse> getAllSections() {
        return sectionRepository.findAll().stream().map(this::mapToSectionResponse).collect(Collectors.toList());
    }

    @Override
    public List<SectionResponse> getTemplateSections(Long templateId) {
        return sectionRepository.findByTemplateIdOrderByDisplayOrderAsc(templateId).stream()
                .map(this::mapToSectionResponse).collect(Collectors.toList());
    }

    @Override
    @Transactional
    public void deleteSection(Long id) {
        sectionRepository.deleteById(id);
    }

    // -- Placeholders --
    @Override
    @Transactional
    public PlaceholderResponse createPlaceholder(PlaceholderRequest request) {
        AgreementPlaceholder placeholder = new AgreementPlaceholder();
        updatePlaceholderEntity(placeholder, request);
        placeholder = placeholderRepository.save(placeholder);
        return mapToPlaceholderResponse(placeholder);
    }

    @Override
    @Transactional
    public PlaceholderResponse updatePlaceholder(Long id, PlaceholderRequest request) {
        AgreementPlaceholder placeholder = placeholderRepository.findById(id).orElseThrow();
        updatePlaceholderEntity(placeholder, request);
        placeholder = placeholderRepository.save(placeholder);
        return mapToPlaceholderResponse(placeholder);
    }

    @Override
    public List<PlaceholderResponse> getAllPlaceholders() {
        return placeholderRepository.findAll().stream().map(this::mapToPlaceholderResponse)
                .collect(Collectors.toList());
    }

    @Override
    public List<PlaceholderResponse> getPlaceholdersByTemplate(Long templateId) {
        return placeholderRepository.findByTemplateIdAndActiveTrue(templateId).stream()
                .map(this::mapToPlaceholderResponse).collect(Collectors.toList());
    }

    @Override
    public List<PlaceholderResponse> getPlaceholdersBySection(Long sectionId) {
        return placeholderRepository.findBySectionsId(sectionId).stream()
                .map(this::mapToPlaceholderResponse).collect(Collectors.toList());
    }

    @Override
    @Transactional
    public void deactivatePlaceholder(Long id) {
        AgreementPlaceholder placeholder = placeholderRepository.findById(id).orElseThrow();
        placeholder.setActive(false);
        placeholderRepository.save(placeholder);
    }

    // -- Workflows --
    @Override
    @Transactional
    public WorkflowResponse createWorkflow(WorkflowRequest request) {
        final AgreementWorkflow workflow = new AgreementWorkflow();
        workflow.setName(request.getName());
        workflow.setDescription(request.getDescription());
        workflow.setActive(request.isActive());

        List<AgreementWorkflowStage> stages = (request.getStages() == null ? java.util.List.<WorkflowStageRequest>of()
                : request.getStages()).stream().map(s -> {
                    AgreementWorkflowStage stage = new AgreementWorkflowStage();
                    stage.setWorkflow(workflow);
                    stage.setName(s.getName());
                    stage.setStageOrder(s.getStageOrder());
                    stage.setPermissionRequired(s.getPermissionRequired());
                    stage.setCanReturn(s.isCanReturn());
                    stage.setCanApprove(s.isCanApprove());
                    stage.setCanReject(s.isCanReject());
                    return stage;
                }).collect(Collectors.toList());
        workflow.setStages(stages);

        AgreementWorkflow savedWorkflow = workflowRepository.save(workflow);
        return mapToWorkflowResponse(savedWorkflow);
    }

    @Override
    @Transactional
    public WorkflowResponse updateWorkflow(Long id, WorkflowRequest request) {
        AgreementWorkflow workflow = workflowRepository.findById(id).orElseThrow();
        workflow.setName(request.getName());
        workflow.setDescription(request.getDescription());
        workflow.setActive(request.isActive());

        workflow.getStages().clear();
        if (request.getStages() != null)
            for (WorkflowStageRequest s : request.getStages()) {
                AgreementWorkflowStage stage = new AgreementWorkflowStage();
                stage.setWorkflow(workflow);
                stage.setName(s.getName());
                stage.setStageOrder(s.getStageOrder());
                stage.setPermissionRequired(s.getPermissionRequired());
                stage.setCanReturn(s.isCanReturn());
                stage.setCanApprove(s.isCanApprove());
                stage.setCanReject(s.isCanReject());
                workflow.getStages().add(stage);
            }

        AgreementWorkflow savedWorkflow = workflowRepository.save(workflow);
        return mapToWorkflowResponse(savedWorkflow);
    }

    @Override
    public List<WorkflowResponse> getAllWorkflows() {
        return workflowRepository.findAll().stream().map(this::mapToWorkflowResponse).collect(Collectors.toList());
    }

    @Override
    public WorkflowResponse getWorkflowById(Long id) {
        return workflowRepository.findById(id).map(this::mapToWorkflowResponse).orElseThrow();
    }

    @Override
    @Transactional
    public void deleteAgreement(Long agreementId, Long userId) {
        Agreement agreement = agreementRepository.findById(agreementId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Agreement not found"));
        List<AgreementFieldValue> fieldValues = fieldValueRepository.findByAgreementId(agreementId);
        fieldValueRepository.deleteAll(fieldValues);

        List<AgreementSectionData> sectionDataList = sectionDataRepository.findByAgreementId(agreementId);
        sectionDataRepository.deleteAll(sectionDataList);
        List<AgreementAudit> audits = auditRepository.findByAgreementIdOrderByActionDateDesc(agreementId);
        auditRepository.deleteAll(audits);
        deleteFileIfExists(agreement.getGeneratedDocxPath());
        deleteFileIfExists(agreement.getGeneratedPdfPath());
        agreementRepository.delete(agreement);
    }

    private void deleteFileIfExists(String filePath) {
        if (filePath == null || filePath.isBlank())
            return;
        try {
            Path path = Paths.get(filePath);
            Files.deleteIfExists(path);
        } catch (IOException e) {
            // Log but do not fail the transaction; file may already be gone
            System.err.println("Warning: could not delete file at path: " + filePath + " – " + e.getMessage());
        }
    }

    // --- Mappers ---
    private void applyWorkflow(AgreementTemplate template, Long workflowId) {
        if (workflowId == null) {
            return;
        }
        template.setWorkflow(workflowRepository.findById(workflowId)
                .orElseThrow(() -> new RuntimeException("Workflow not found")));
    }

    private TemplateResponse mapToTemplateResponse(AgreementTemplate entity) {
        TemplateResponse response = new TemplateResponse();
        response.setId(entity.getId());
        response.setName(entity.getName());
        response.setDescription(entity.getDescription());
        response.setCategory(entity.getCategory());
        response.setActive(entity.isActive());
        response.setCreatedBy(entity.getCreatedBy());
        response.setCreatedDate(entity.getCreatedDate());
        if (entity.getCurrentVersion() != null) {
            response.setCurrentVersionId(entity.getCurrentVersion().getId());
        }
        if (entity.getImagePath() != null) {
            response.setImageUrl("/admin/agreements/templates/" + entity.getId() + "/image");
        }
        if (entity.getWorkflow() != null) {
            response.setWorkflowId(entity.getWorkflow().getId());
            response.setWorkflowName(entity.getWorkflow().getName());
            response.setWorkflowStageCount(entity.getWorkflow().getStages() != null
                    ? entity.getWorkflow().getStages().size()
                    : 0);
        } else {
            response.setWorkflowStageCount(0);
        }
        if (entity.getId() != null) {
            response.setFieldCount(placeholderRepository.findByTemplateIdAndActiveTrue(entity.getId()).size());
            response.setSectionCount(sectionRepository.findByTemplateId(entity.getId()).size());
        } else {
            response.setFieldCount(0);
            response.setSectionCount(0);
        }
        return response;
    }

    private AgreementListResponse mapToAgreementListResponse(Agreement entity, Long userId) {
        AgreementListResponse response = new AgreementListResponse();
        response.setId(entity.getId());
        response.setStatus(entity.getStatus());
        response.setCurrentStage(getAgreementStageName(entity));
        PayrollPermissionCode currentPermission = getAgreementStagePermission(entity);
        response.setCurrentPermission(currentPermission != null ? currentPermission.name() : null);
        response.setCreatedBy(entity.getCreatedBy());
        response.setCreatedDate(entity.getCreatedDate());
        response.setCanOpen(canOpenAgreement(entity, userId));
        response.setCanDownload(canDownloadAgreement(entity, userId));
        response.setTemplateName(
                entity.getTemplateVersion() != null && entity.getTemplateVersion().getTemplate() != null
                        ? entity.getTemplateVersion().getTemplate().getName()
                        : null);
        return response;
    }

    private PayrollPermissionCode getAgreementStagePermission(Agreement agreement) {
        if ("COMPLETED".equals(agreement.getStatus()) || "REJECTED".equals(agreement.getStatus())) {
            return null;
        }
        if ("DRAFT".equals(agreement.getStatus())) {
            return PayrollPermissionCode.AGREEMENT_EDIT_USER_SECTION;
        }
        if (agreement.getCurrentStage() != null) {
            return parsePermission(agreement.getCurrentStage().getPermissionRequired());
        }
        if ("ADMIN_REVIEW".equals(agreement.getStatus())) {
            return PayrollPermissionCode.AGREEMENT_EDIT_ADMIN_SECTION;
        }
        if ("CEO_REVIEW".equals(agreement.getStatus())) {
            return PayrollPermissionCode.AGREEMENT_EDIT_CEO_SECTION;
        }
        return null;
    }

    private String getAgreementStageName(Agreement agreement) {
        if (agreement.getCurrentStage() != null) {
            return agreement.getCurrentStage().getName();
        }
        PayrollPermissionCode permission = getAgreementStagePermission(agreement);
        if (PayrollPermissionCode.AGREEMENT_EDIT_USER_SECTION.equals(permission))
            return "User Section";
        if (PayrollPermissionCode.AGREEMENT_EDIT_ADMIN_SECTION.equals(permission))
            return "Admin Section";
        if (PayrollPermissionCode.AGREEMENT_EDIT_CEO_SECTION.equals(permission))
            return "CEO Approval";
        if ("COMPLETED".equals(agreement.getStatus()))
            return "Completed";
        if ("REJECTED".equals(agreement.getStatus()))
            return "Rejected";
        return null;
    }

    private boolean canOpenAgreement(Agreement agreement, Long userId) {
        if (agreement.getCreatedBy() != null && agreement.getCreatedBy().equals(userId)) {
            return true;
        }
        // CEO can access any agreement regardless of its current stage or status
        if (hasPermission(userId, PayrollPermissionCode.AGREEMENT_EDIT_CEO_SECTION)) {
            return true;
        }
        PayrollPermissionCode permission = getAgreementStagePermission(agreement);
        return permission != null && userPermissionRepository.existsByUserIdAndPermissionCode(userId, permission);
    }

    private boolean canDownloadAgreement(Agreement agreement, Long userId) {

        // Only completed agreements can be downloaded
        if (!"COMPLETED".equals(agreement.getStatus())) {
            return false;
        }

        // CEO can download any completed agreement
        if (hasPermission(
                userId,
                PayrollPermissionCode.AGREEMENT_EDIT_CEO_SECTION)) {
            return true;
        }

        // Normal user can download their own completed agreement
        return agreement.getCreatedBy() != null
                && agreement.getCreatedBy().equals(userId)
                && hasPermission(
                        userId,
                        PayrollPermissionCode.AGREEMENT_EDIT_USER_SECTION);
    }

    private PayrollPermissionCode parsePermission(String permission) {
        if (permission == null || permission.trim().isEmpty()) {
            return null;
        }
        try {
            return PayrollPermissionCode.valueOf(permission);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private void updateSectionEntity(AgreementSection section, SectionRequest request) {
        section.setName(request.getName());
        section.setDisplayOrder(request.getDisplayOrder());
        section.setPermissionRequired(request.getPermissionRequired());
        section.setVisible(request.isVisible());
        section.setEditable(request.isEditable());
        if (request.getTemplateId() != null) {
            section.setTemplate(templateRepository.findById(request.getTemplateId()).orElse(null));
        }
    }

    private SectionResponse mapToSectionResponse(AgreementSection entity) {
        SectionResponse response = new SectionResponse();
        response.setId(entity.getId());
        response.setName(entity.getName());
        response.setDisplayOrder(entity.getDisplayOrder());
        response.setPermissionRequired(entity.getPermissionRequired());
        response.setVisible(entity.isVisible());
        response.setEditable(entity.isEditable());
        if (entity.getTemplate() != null) {
            response.setTemplateId(entity.getTemplate().getId());
        }
        return response;
    }

    private void updatePlaceholderEntity(AgreementPlaceholder placeholder, PlaceholderRequest request) {
        placeholder.setName(request.getName());
        placeholder.setDisplayName(request.getDisplayName());
        placeholder.setDescription(request.getDescription());
        placeholder.setDataType(request.getDataType() != null ? request.getDataType() : "TEXT");
        placeholder.setInputType(request.getInputType() != null ? request.getInputType() : "TEXT");
        placeholder.setLookupGroupCode(request.getLookupGroupCode());
        placeholder.setRequired(request.isRequired());
        placeholder.setValidationRules(request.getValidationRules());
        placeholder.setPermissionRequired(request.getPermissionRequired());
        placeholder.setDisplayOrder(request.getDisplayOrder());
        if (request.getSectionIds() != null && !request.getSectionIds().isEmpty()) {
            placeholder.setSections(new java.util.HashSet<>(sectionRepository.findAllById(request.getSectionIds())));
        } else {
            placeholder.setSections(new java.util.HashSet<>());
        }
        if (request.getTemplateId() != null) {
            placeholder.setTemplate(templateRepository.findById(request.getTemplateId()).orElse(null));
        }
    }

    private PlaceholderResponse mapToPlaceholderResponse(AgreementPlaceholder entity) {
        PlaceholderResponse response = new PlaceholderResponse();
        response.setId(entity.getId());
        response.setName(entity.getName());
        response.setDisplayName(entity.getDisplayName());
        response.setDescription(entity.getDescription());
        if (entity.getSections() != null && !entity.getSections().isEmpty()) {
            response.setSections(
                    entity.getSections().stream().map(this::mapToSectionResponse).collect(Collectors.toList()));
            response.setSectionIds(
                    entity.getSections().stream().map(AgreementSection::getId).collect(Collectors.toList()));
            response.setSectionNames(
                    entity.getSections().stream().map(AgreementSection::getName).collect(Collectors.toList()));
        } else {
            response.setSections(new java.util.ArrayList<>());
            response.setSectionIds(new java.util.ArrayList<>());
            response.setSectionNames(new java.util.ArrayList<>());
        }
        response.setDataType(entity.getDataType());
        response.setInputType(entity.getInputType());
        response.setLookupGroupCode(entity.getLookupGroupCode());
        response.setRequired(entity.isRequired());
        response.setValidationRules(entity.getValidationRules());
        response.setPermissionRequired(entity.getPermissionRequired());
        response.setDisplayOrder(entity.getDisplayOrder());
        response.setActive(entity.isActive());
        if (entity.getTemplate() != null) {
            response.setTemplateId(entity.getTemplate().getId());
            response.setTemplateName(entity.getTemplate().getName());
        }
        return response;
    }

    private WorkflowResponse mapToWorkflowResponse(AgreementWorkflow entity) {
        WorkflowResponse response = new WorkflowResponse();
        response.setId(entity.getId());
        response.setName(entity.getName());
        response.setDescription(entity.getDescription());
        response.setActive(entity.isActive());
        response.setStages(
                entity.getStages().stream().map(this::mapToWorkflowStageResponse).collect(Collectors.toList()));
        return response;
    }

    private WorkflowStageResponse mapToWorkflowStageResponse(AgreementWorkflowStage entity) {
        WorkflowStageResponse response = new WorkflowStageResponse();
        response.setId(entity.getId());
        response.setName(entity.getName());
        response.setStageOrder(entity.getStageOrder());
        response.setPermissionRequired(entity.getPermissionRequired());
        response.setCanReturn(entity.isCanReturn());
        response.setCanApprove(entity.isCanApprove());
        response.setCanReject(entity.isCanReject());
        return response;
    }

    private boolean hasPermission(Long userId, PayrollPermissionCode permission) {
        return permission != null && userPermissionRepository.existsByUserIdAndPermissionCode(userId, permission);
    }
}
