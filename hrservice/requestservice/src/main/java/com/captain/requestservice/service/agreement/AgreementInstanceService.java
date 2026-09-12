package com.captain.requestservice.service.agreement;

import com.captain.requestservice.dto.agreement.AgreementDtos.*;
import com.captain.requestservice.entity.UserPermission;
import com.captain.requestservice.entity.agreement.*;
import com.captain.requestservice.enums.PayrollPermissionCode;
import com.captain.requestservice.repository.UserPermissionRepository;
import com.captain.requestservice.repository.UserRepository;
import com.captain.requestservice.repository.agreement.*;
import com.captain.requestservice.service.WebPushService;
import lombok.RequiredArgsConstructor;

import org.docx4j.Docx4J;
import org.docx4j.XmlUtils;
import org.docx4j.TraversalUtil;
// import org.docx4j.convert.out.ConversionFeatures;
// import org.docx4j.convert.out.FOSettings;
import org.docx4j.dml.CTBlip;
import org.docx4j.dml.wordprocessingDrawing.Inline;
// import org.docx4j.fonts.BestMatchingMapper;
import org.docx4j.openpackaging.packages.WordprocessingMLPackage;
import org.docx4j.openpackaging.parts.WordprocessingML.BinaryPartAbstractImage;
import org.docx4j.relationships.Relationship;
import org.docx4j.wml.ContentAccessor;
import org.docx4j.wml.Drawing;
import org.docx4j.wml.ObjectFactory;
import org.docx4j.wml.P;
import org.docx4j.wml.R;
import org.docx4j.wml.SdtElement;
import org.docx4j.wml.Tag;
import org.docx4j.wml.Tc;
import org.docx4j.wml.Text;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.beans.factory.annotation.Value;
import java.io.OutputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AgreementInstanceService {
    private static final String STATUS_DRAFT = "DRAFT";
    private static final String STATUS_ADMIN_REVIEW = "ADMIN_REVIEW";
    private static final String STATUS_CEO_REVIEW = "CEO_REVIEW";
    private static final String STATUS_COMPLETED = "COMPLETED";
    private static final String STATUS_REJECTED = "REJECTED";
    private static final long DEFAULT_IMAGE_WIDTH_EMU = 2_286_000L;

    private static final PayrollPermissionCode USER_SECTION_PERMISSION = PayrollPermissionCode.AGREEMENT_EDIT_USER_SECTION;
    private static final PayrollPermissionCode ADMIN_SECTION_PERMISSION = PayrollPermissionCode.AGREEMENT_EDIT_ADMIN_SECTION;
    private static final PayrollPermissionCode CEO_SECTION_PERMISSION = PayrollPermissionCode.AGREEMENT_EDIT_CEO_SECTION;

    private final AgreementRepository agreementRepository;
    private final AgreementSectionRepository sectionRepository;
    private final AgreementFieldValueRepository fieldValueRepository;
    private final AgreementPlaceholderRepository placeholderRepository;
    private final UserPermissionRepository userPermissionRepository;
    private final AgreementAuditRepository auditRepository;
    private final WebPushService webPushService;
    private final AgreementTemplateVersionRepository templateVersionRepository;
    private final AgreementTemplateRepository templateRepository;
    private final AgreementCategoryRepository categoryRepository;
    private final UserCategoryAccessRepository userCategoryAccessRepository;
    private final UserRepository userRepository;
    private final AgreementSectionDataRepository sectionDataRepository;

    @Value ("${document.libreoffice.path:libreoffice}")
    private String libreOfficePath;

    @Transactional(readOnly = true)
    public List<TemplateResponse> getAvailableTemplates(Long userId, String categoryFilter) {
        requireAnyPermission(userId, PayrollPermissionCode.AGREEMENT_CREATE, USER_SECTION_PERMISSION);

        // Determine which categories this user has been granted access to.
        // CEO/admin users with no specific category grants see all templates.
        List<Long> allowedCategoryIds = userCategoryAccessRepository.findCategoryIdsByUserId(userId);

        return templateRepository.findAll().stream()
                .filter(AgreementTemplate::isActive)
                .filter(template -> template.getCurrentVersion() != null)
                .filter(template -> categoryFilter == null || categoryFilter.isBlank()
                        || categoryFilter.equals(template.getCategory()))
                // If the user has specific category grants, only show templates from those
                // categories.
                // If no grants are recorded, fall back to showing nothing so the CEO must
                // explicitly grant.
                // Admins/CEOs who also have CEO_SECTION_PERMISSION bypass the filter entirely.
                .filter(template -> {
                    if (hasPermission(userId, CEO_SECTION_PERMISSION)
                            || hasPermission(userId, ADMIN_SECTION_PERMISSION)) {
                        return true; // admins and CEOs see everything
                    }
                    if (allowedCategoryIds.isEmpty()) {
                        return false; // regular users with no grants see nothing
                    }
                    // Match by category name stored on the template against the allowed category
                    // ids
                    return categoryRepository.findAll().stream()
                            .filter(cat -> allowedCategoryIds.contains(cat.getId()))
                            .anyMatch(cat -> cat.getName().equals(template.getCategory()));
                })
                .map(this::mapToTemplateResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public Agreement createAgreementInstance(Long templateVersionId, Long userId) {
        requireAnyPermission(userId, PayrollPermissionCode.AGREEMENT_CREATE, USER_SECTION_PERMISSION);

        AgreementTemplateVersion version = templateVersionRepository.findById(templateVersionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Template version not found"));

        Agreement agreement = new Agreement();
        agreement.setStatus(STATUS_DRAFT);
        agreement.setCreatedBy(userId);
        agreement.setTemplateVersion(version);
        agreement.setWorkflow(version.getTemplate().getWorkflow());
        agreement = agreementRepository.save(agreement);

        logAction(agreement, userId, "CREATED", null);
        return agreement;
    }

    @Transactional(readOnly = true)
    public AgreementInstanceResponse getAgreementInstance(Long agreementId, Long userId) {
        Agreement agreement = findAgreement(agreementId);
        ensureCanOpenAgreement(agreement, userId);
        return mapToAgreementInstanceResponse(agreement, userId);
    }

    @Transactional
    public void updateAgreementSection(Long agreementId, Long sectionId, Map<String, String> fieldValues, Long userId) {
        Agreement agreement = findAgreement(agreementId);
        AgreementSection section = sectionRepository.findById(sectionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Section not found"));

        PayrollPermissionCode stagePermission = getEffectiveStagePermission(agreement);
        PayrollPermissionCode sectionPermission = parsePermission(section.getPermissionRequired());
        if (sectionPermission == null || !sectionPermission.equals(stagePermission)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "This section is not editable in the current agreement stage");
        }
        requirePermission(userId, sectionPermission);

        for (Map.Entry<String, String> entry : fieldValues.entrySet()) {
            String placeholderName = entry.getKey();
            String value = entry.getValue();

            Long templateId = agreement.getTemplateVersion() != null
                    && agreement.getTemplateVersion().getTemplate() != null
                            ? agreement.getTemplateVersion().getTemplate().getId()
                            : null;
            Optional<AgreementPlaceholder> placeholderOpt = templateId != null
                    ? placeholderRepository.findByNameAndTemplateId(placeholderName, templateId)
                    : java.util.Optional.empty();
            if (placeholderOpt.isEmpty())
                continue;

            AgreementPlaceholder placeholder = placeholderOpt.get();
            if (placeholder.getSections() == null
                    || placeholder.getSections().stream().noneMatch(s -> s.getId().equals(section.getId()))) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Placeholder does not belong to the specified section");
            }

            PayrollPermissionCode fieldPermission = parsePermission(placeholder.getPermissionRequired());
            if (fieldPermission != null) {
                requirePermission(userId, fieldPermission);
            }

            AgreementFieldValue fieldValue = fieldValueRepository.findByAgreementId(agreementId).stream()
                    .filter(fv -> fv.getPlaceholder().getId().equals(placeholder.getId()))
                    .findFirst()
                    .orElse(new AgreementFieldValue());

            String oldValue = fieldValue.getValue();
            boolean isNew = fieldValue.getId() == null;

            fieldValue.setAgreement(agreement);
            fieldValue.setPlaceholder(placeholder);
            fieldValue.setValue(value);
            fieldValueRepository.save(fieldValue);

            if (isNew || (oldValue == null && value != null) || (oldValue != null && !oldValue.equals(value))) {
                AgreementAudit audit = new AgreementAudit();
                audit.setAgreementId(agreement.getId());
                audit.setTemplateId(getTemplateId(agreement));
                audit.setUserId(userId);
                audit.setAction("FIELD_UPDATED");
                audit.setEntityType("FIELD:" + placeholderName);
                audit.setOldValue(oldValue);
                audit.setNewValue(value);
                auditRepository.save(audit);
            }
        }
    }

    @Transactional
    public void submitAgreement(Long agreementId, Long userId) {
        Agreement agreement = findAgreement(agreementId);
        PayrollPermissionCode currentPermission = getEffectiveStagePermission(agreement);

        if (USER_SECTION_PERMISSION.equals(currentPermission)) {
            requirePermission(userId, USER_SECTION_PERMISSION);
            advanceToPermissionStage(agreement, CEO_SECTION_PERMISSION, STATUS_CEO_REVIEW);
            logAction(agreement, userId, "USER_SUBMITTED", null);
        } else if (ADMIN_SECTION_PERMISSION.equals(currentPermission)) {
            requirePermission(userId, ADMIN_SECTION_PERMISSION);
            advanceToPermissionStage(agreement, CEO_SECTION_PERMISSION, STATUS_CEO_REVIEW);
            logAction(agreement, userId, "ADMIN_SUBMITTED", null);
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Agreement is not in a submit stage");
        }

        agreementRepository.save(agreement);
        notifyUsersForCurrentStage(agreement);
    }

    @Transactional
    public void approveAgreement(Long agreementId, Long userId, String comments) {
        Agreement agreement = findAgreement(agreementId);
        if (!CEO_SECTION_PERMISSION.equals(getEffectiveStagePermission(agreement))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Agreement is not in CEO approval stage");
        }

        requirePermission(userId, CEO_SECTION_PERMISSION);
        generateFinalDocument(agreement);
        agreement.setStatus(STATUS_COMPLETED);
        agreement.setCurrentStage(null);
        agreement.setCompletedDate(java.time.LocalDateTime.now());
        agreementRepository.save(agreement);
        logAction(agreement, userId, "CEO_APPROVED", comments);
    }

    @Transactional
    public void rejectAgreement(Long agreementId, Long userId, String comments) {
        Agreement agreement = findAgreement(agreementId);
        PayrollPermissionCode currentPermission = getEffectiveStagePermission(agreement);
        if (currentPermission == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Agreement is not in a rejectable stage");
        }
        requirePermission(userId, currentPermission);

        agreement.setStatus(STATUS_REJECTED);
        agreement.setCurrentStage(null);
        agreementRepository.save(agreement);
        logAction(agreement, userId, "REJECTED", comments);
    }

    @Transactional
    public void returnAgreement(Long agreementId, Long userId, String comments) {
        Agreement agreement = findAgreement(agreementId);
        PayrollPermissionCode currentPermission = getEffectiveStagePermission(agreement);
        if (CEO_SECTION_PERMISSION.equals(currentPermission)) {
            requirePermission(userId, CEO_SECTION_PERMISSION);
            advanceToPermissionStage(agreement, ADMIN_SECTION_PERMISSION, STATUS_ADMIN_REVIEW);
        } else if (ADMIN_SECTION_PERMISSION.equals(currentPermission)) {
            requirePermission(userId, ADMIN_SECTION_PERMISSION);
            agreement.setStatus(STATUS_DRAFT);
            agreement.setCurrentStage(null);
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Agreement cannot be returned from this stage");
        }

        agreementRepository.save(agreement);
        logAction(agreement, userId, "RETURNED", comments);
    }

    @Transactional(readOnly = true)
    public Resource downloadFinalDocument(Long agreementId, Long userId) {
        Agreement agreement = findAgreement(agreementId);
        if (!STATUS_COMPLETED.equals(agreement.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Agreement is not completed");
        }
        if (!canDownloadAgreement(agreement, userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "User does not have permission to download this agreement");
        }
        if (agreement.getGeneratedDocxPath() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Generated document not found");
        }

        try {
            Resource resource = new UrlResource(Paths.get(agreement.getGeneratedDocxPath()).toUri());
            if (resource.exists() && resource.isReadable()) {
                return resource;
            }
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Generated document not readable");
        } catch (MalformedURLException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Generated document path is invalid");
        }
    }

    @Transactional(readOnly = true)
    public Resource downloadFinalDocumentPdf(Long agreementId, Long userId) {
        Agreement agreement = findAgreement(agreementId);
        if (!STATUS_COMPLETED.equals(agreement.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Agreement is not completed");
        }
        if (!canDownloadAgreement(agreement, userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "User does not have permission to download this agreement");
        }
        if (agreement.getGeneratedDocxPath() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Generated document not found");
        }

        try {
            Path docxPath = Paths.get(agreement.getGeneratedDocxPath());
            Path pdfPath = resolvePdfPath(agreement, docxPath);
            ensurePdfGenerated(docxPath, pdfPath);

            Resource resource = new UrlResource(pdfPath.toUri());
            if (resource.exists() && resource.isReadable()) {
                return resource;
            }
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Generated PDF document not readable");
        } catch (MalformedURLException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Generated PDF document path is invalid");
        } catch (Exception e) {
            System.err.println("AgreementInstanceService: Failed to generate or read PDF for agreement " + agreementId);
            e.printStackTrace();
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Failed to generate or read PDF: " + e.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getCategories() {
        return categoryRepository.findAll().stream()
                .map(category -> {
                    CategoryResponse response = new CategoryResponse();
                    response.setId(category.getId());
                    response.setName(category.getName());
                    response.setDescription(category.getDescription());
                    response.setActive(category.getActive());
                    response.setCode(category.getCode());
                    response.setDisplayOrder(category.getDisplayOrder());
                    return response;
                })
                .collect(Collectors.toList());
    }

    public String createCategory(CategoryResponse request, Long userId) {
        requirePermission(userId, CEO_SECTION_PERMISSION);
        AgreementCategory category = new AgreementCategory();
        category.setName(request.getName());
        category.setCode(request.getCode());
        category.setDescription(request.getDescription());
        category.setActive(request.getActive());
        category.setDisplayOrder(request.getDisplayOrder());
        categoryRepository.save(category);

        if (category.getId() != null) {
            return "Category created successfully";
        } else {
            return "Category creation failed";
        }
    }

    public String updateCategory(Long categoryId, CategoryResponse request, Long userId) {
        requirePermission(userId, CEO_SECTION_PERMISSION);
        AgreementCategory category = categoryRepository.findById(categoryId).get();
        category.setName(request.getName());
        category.setCode(request.getCode());
        category.setDescription(request.getDescription());
        category.setActive(request.getActive());
        category.setDisplayOrder(request.getDisplayOrder());
        categoryRepository.save(category);
        return "Category updated successfully";
    }

    public CategoryResponse getCategory(Long categoryId) {
        return categoryRepository.findById(categoryId)
                .map(category -> {
                    CategoryResponse response = new CategoryResponse();
                    response.setId(category.getId());
                    response.setName(category.getName());
                    response.setDescription(category.getDescription());
                    response.setActive(category.getActive());
                    response.setCode(category.getCode());
                    response.setDisplayOrder(category.getDisplayOrder());
                    return response;
                })
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
    }

    public void deleteCategory(Long categoryId, Long userId) {
        requirePermission(userId, CEO_SECTION_PERMISSION);
        categoryRepository.deleteById(categoryId);
    }

    public String deactivateCategory(Long categoryId, Long userId) {
        requirePermission(userId, CEO_SECTION_PERMISSION);
        AgreementCategory category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
        category.setActive(false);
        categoryRepository.save(category);
        return "Category deactivated successfully";
    }

    public String activateCategory(Long categoryId, Long userId) {
        requirePermission(userId, CEO_SECTION_PERMISSION);
        AgreementCategory category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
        category.setActive(true);
        categoryRepository.save(category);
        return "Category activated successfully";
    }

    // ---- Category Access Management ----

    @Transactional
    public CategoryAccessResponse grantCategoryAccess(CategoryAccessRequest request, Long grantedBy) {
        requirePermission(grantedBy, CEO_SECTION_PERMISSION);

        AgreementCategory category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        com.captain.requestservice.entity.User user = userRepository.findById(request.getUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (userCategoryAccessRepository.existsByUserIdAndCategoryId(user.getId(), category.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "User already has access to this category");
        }

        UserCategoryAccess access = new UserCategoryAccess();
        access.setUser(user);
        access.setCategory(category);
        access.setGrantedBy(grantedBy);
        access = userCategoryAccessRepository.save(access);

        return mapToCategoryAccessResponse(access);
    }

    @Transactional
    public void revokeCategoryAccess(Long userId, Long categoryId, Long revokedBy) {
        requirePermission(revokedBy, CEO_SECTION_PERMISSION);
        if (!userCategoryAccessRepository.existsByUserIdAndCategoryId(userId, categoryId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Access grant not found");
        }
        userCategoryAccessRepository.deleteByUserIdAndCategoryId(userId, categoryId);
    }

    @Transactional(readOnly = true)
    public List<CategoryAccessResponse> getCategoryAccessForCategory(Long categoryId) {
        return userCategoryAccessRepository.findByCategoryIdWithUser(categoryId).stream()
                .map(this::mapToCategoryAccessResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<CategoryAccessResponse> getCategoryAccessForUser(Long userId) {
        return userCategoryAccessRepository.findByUserId(userId).stream()
                .map(this::mapToCategoryAccessResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<CategoryAccessResponse> getAllCategoryAccess() {
        return userCategoryAccessRepository.findAllWithDetails().stream()
                .map(this::mapToCategoryAccessResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<Long> getMyAccessibleCategoryIds(Long userId) {
        if (hasPermission(userId, CEO_SECTION_PERMISSION) || hasPermission(userId, ADMIN_SECTION_PERMISSION)) {
            return categoryRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc().stream()
                    .map(AgreementCategory::getId)
                    .collect(Collectors.toList());
        }
        return userCategoryAccessRepository.findCategoryIdsByUserId(userId);
    }

    @Transactional(readOnly = true)
    public List<Long> getMyAccessibleAgreementIds(Long userId) {
        // CEO/admin bypass: return all template IDs directly, no category lookup needed
        if (hasPermission(userId, CEO_SECTION_PERMISSION) || hasPermission(userId, ADMIN_SECTION_PERMISSION)) {
            return templateRepository.findAll().stream()
                    .map(AgreementTemplate::getId)
                    .collect(Collectors.toList());
        }

        // For regular users: get their allowed category IDs → resolve to names → find
        // matching templates
        List<Long> categoryIds = getMyAccessibleCategoryIds(userId);
        if (categoryIds.isEmpty()) {
            return new ArrayList<>();
        }

        // findAllById is built-in to JpaRepository — no custom query needed to resolve
        // IDs → entities
        List<String> categoryNames = categoryRepository.findAllById(categoryIds).stream()
                .map(AgreementCategory::getName)
                .collect(Collectors.toList());

        return templateRepository.findByAgreementCategoryIn(categoryNames);
    }

    @Transactional
    public void discardAgreement(Long agreementId, Long userId) {
        Agreement agreement = findAgreement(agreementId);

        if (!STATUS_DRAFT.equals(agreement.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Only DRAFT agreements can be discarded.");
        }
        if (!userId.equals(agreement.getCreatedBy())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "You can only discard your own draft agreements.");
        }

        // 1. Delete field values
        fieldValueRepository.deleteAll(fieldValueRepository.findByAgreementId(agreementId));
        // 2. Delete section data
        sectionDataRepository.deleteAll(sectionDataRepository.findByAgreementId(agreementId));
        // 3. Delete audit entries
        auditRepository.deleteAll(auditRepository.findByAgreementIdOrderByActionDateDesc(agreementId));
        // 4. Delete files from disk (drafts usually have none)
        deleteFileIfExists(agreement.getGeneratedDocxPath());
        deleteFileIfExists(agreement.getGeneratedPdfPath());
        // 5. Delete the agreement
        agreementRepository.delete(agreement);
    }

    private void deleteFileIfExists(String filePath) {
        if (filePath == null || filePath.isBlank())
            return;
        try {
            Files.deleteIfExists(Paths.get(filePath));
        } catch (IOException e) {
            System.err.println("Warning: could not delete file: " + filePath);
        }
    }

    private CategoryAccessResponse mapToCategoryAccessResponse(UserCategoryAccess access) {
        CategoryAccessResponse dto = new CategoryAccessResponse();
        dto.setId(access.getId());
        dto.setUserId(access.getUser().getId());
        dto.setUserName(access.getUser().getName());
        dto.setUserEmail(access.getUser().getEmail());
        dto.setCategoryId(access.getCategory().getId());
        dto.setCategoryName(access.getCategory().getName());
        dto.setCategoryCode(access.getCategory().getCode());
        dto.setGrantedBy(access.getGrantedBy());
        dto.setGrantedAt(access.getGrantedAt());
        return dto;
    }

    private Path resolvePdfPath(Agreement agreement, Path docxPath) {
        if (agreement.getGeneratedPdfPath() != null && !agreement.getGeneratedPdfPath().isBlank()) {
            return Paths.get(agreement.getGeneratedPdfPath());
        }
        return docxPath.resolveSibling(docxPath.getFileName().toString().replace(".docx", ".pdf"));
    }

    private void ensurePdfGenerated(Path docxPath, Path pdfPath) throws Exception {
        if (!Files.exists(pdfPath)) {
            generatePdfFromDocx(docxPath, pdfPath);
        }
    }

    private void generatePdfFromDocx(Path docxPath, Path pdfPath) throws Exception {
        Files.createDirectories(pdfPath.getParent());

        Path outputDirectory = pdfPath.getParent();

        ProcessBuilder processBuilder = new ProcessBuilder(
                libreOfficePath,
                "--headless",
                "--convert-to", "pdf",
                "--outdir", outputDirectory.toAbsolutePath().toString(),
                docxPath.toAbsolutePath().toString());
        processBuilder.redirectErrorStream(true);

        Process process = processBuilder.start();
        String output = new String(
                process.getInputStream().readAllBytes(),
                java.nio.charset.StandardCharsets.UTF_8);
        int exitCode = process.waitFor();

        if (exitCode != 0) {
            throw new RuntimeException(
                    "LibreOffice PDF conversion failed (exit " + exitCode + "). Output: " + output);
        }

        // LibreOffice names the output file after the input file stem, e.g.
        // agreement_1_abc123.docx → agreement_1_abc123.pdf
        String generatedFileName = docxPath.getFileName()
                .toString()
                .replaceFirst("(?i)\\.docx$", ".pdf");
        Path generatedPdf = outputDirectory.resolve(generatedFileName);

        if (!Files.exists(generatedPdf)) {
            throw new FileNotFoundException(
                    "LibreOffice did not create the expected PDF: " + generatedPdf
                            + ". Process output: " + output);
        }

        if (!generatedPdf.equals(pdfPath)) {
            Files.move(generatedPdf, pdfPath, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    private void flattenContentControls(WordprocessingMLPackage wordPackage) throws Exception {
        boolean changed = true;
        while (changed) {
            changed = false;
            @SuppressWarnings("unchecked")
            List<Object> contentControls = wordPackage.getMainDocumentPart().getJAXBNodesViaXPath("//w:sdt", false);
            for (Object contentControlObject : contentControls) {
                Object unwrapped = XmlUtils.unwrap(contentControlObject);
                if (unwrapped instanceof SdtElement sdt && flattenContentControl(sdt)) {
                    changed = true;
                }
            }
        }
    }

    private boolean flattenContentControl(SdtElement sdt) {
        if (sdt.getSdtContent() == null || sdt.getSdtContent().getContent().isEmpty()) {
            return false;
        }

        Object parent = sdt.getParent();
        if (!(parent instanceof ContentAccessor contentAccessor)) {
            return false;
        }

        List<Object> siblings = contentAccessor.getContent();
        int index = findSiblingIndex(siblings, sdt);
        if (index == -1) {
            return false;
        }

        List<Object> promotedContent = new ArrayList<>(sdt.getSdtContent().getContent());
        siblings.remove(index);
        siblings.addAll(index, promotedContent);
        return true;
    }

    private int findSiblingIndex(List<Object> siblings, Object target) {
        for (int i = 0; i < siblings.size(); i++) {
            if (XmlUtils.unwrap(siblings.get(i)) == target) {
                return i;
            }
        }
        return -1;
    }

    private Agreement findAgreement(Long agreementId) {
        return agreementRepository.findById(agreementId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Agreement not found"));
    }

    private TemplateResponse mapToTemplateResponse(AgreementTemplate template) {
        TemplateResponse response = new TemplateResponse();
        response.setId(template.getId());
        response.setName(template.getName());
        response.setDescription(template.getDescription());
        response.setCategory(template.getCategory());
        response.setActive(template.isActive());
        response.setCreatedBy(template.getCreatedBy());
        response.setCreatedDate(template.getCreatedDate());
        response.setCurrentVersionId(
                template.getCurrentVersion() != null ? template.getCurrentVersion().getId() : null);
        return response;
    }

    private void advanceToPermissionStage(Agreement agreement, PayrollPermissionCode permission,
            String fallbackStatus) {
        AgreementWorkflowStage stage = findWorkflowStageByPermission(agreement, permission);
        agreement.setCurrentStage(stage);
        agreement.setStatus(stage != null ? "IN_PROGRESS" : fallbackStatus);
    }

    private AgreementWorkflowStage findWorkflowStageByPermission(Agreement agreement,
            PayrollPermissionCode permission) {
        if (agreement.getWorkflow() == null || agreement.getWorkflow().getStages() == null) {
            return null;
        }
        return agreement.getWorkflow().getStages().stream()
                .filter(stage -> permission.name().equals(stage.getPermissionRequired()))
                .findFirst()
                .orElse(null);
    }

    private PayrollPermissionCode getEffectiveStagePermission(Agreement agreement) {
        if (STATUS_COMPLETED.equals(agreement.getStatus()) || STATUS_REJECTED.equals(agreement.getStatus())) {
            return null;
        }
        if (STATUS_DRAFT.equals(agreement.getStatus())) {
            return USER_SECTION_PERMISSION;
        }
        if (agreement.getCurrentStage() != null) {
            return parsePermission(agreement.getCurrentStage().getPermissionRequired());
        }
        if (STATUS_ADMIN_REVIEW.equals(agreement.getStatus())) {
            return ADMIN_SECTION_PERMISSION;
        }
        if (STATUS_CEO_REVIEW.equals(agreement.getStatus())) {
            return CEO_SECTION_PERMISSION;
        }
        return null;
    }

    private String getEffectiveStageName(Agreement agreement) {
        if (agreement.getCurrentStage() != null) {
            return agreement.getCurrentStage().getName();
        }
        PayrollPermissionCode permission = getEffectiveStagePermission(agreement);
        if (USER_SECTION_PERMISSION.equals(permission))
            return "User Section";
        if (ADMIN_SECTION_PERMISSION.equals(permission))
            return "Admin Section";
        if (CEO_SECTION_PERMISSION.equals(permission))
            return "CEO Approval";
        if (STATUS_COMPLETED.equals(agreement.getStatus()))
            return "Completed";
        if (STATUS_REJECTED.equals(agreement.getStatus()))
            return "Rejected";
        return null;
    }

    private AgreementInstanceResponse mapToAgreementInstanceResponse(Agreement agreement, Long userId) {
        PayrollPermissionCode stagePermission = getEffectiveStagePermission(agreement);

        AgreementInstanceResponse response = new AgreementInstanceResponse();
        response.setId(agreement.getId());
        response.setStatus(agreement.getStatus());
        response.setCurrentStage(getEffectiveStageName(agreement));
        response.setCurrentPermission(stagePermission != null ? stagePermission.name() : null);
        response.setCanSubmit(canSubmitAgreement(agreement, userId));
        response.setCanApprove(canApproveAgreement(agreement, userId));
        response.setCanDownload(canDownloadAgreement(agreement, userId));
        response.setPrimaryActionLabel(getPrimaryActionLabel(agreement, userId));
        response.setTemplateName(
                agreement.getTemplateVersion() != null && agreement.getTemplateVersion().getTemplate() != null
                        ? agreement.getTemplateVersion().getTemplate().getName()
                        : null);

        Map<Long, String> valuesByPlaceholderId = fieldValueRepository.findByAgreementId(agreement.getId()).stream()
                .filter(value -> value.getPlaceholder() != null)
                .collect(Collectors.toMap(value -> value.getPlaceholder().getId(), AgreementFieldValue::getValue,
                        (left, right) -> right));

        Long templateId = (agreement.getTemplateVersion() != null
                && agreement.getTemplateVersion().getTemplate() != null)
                        ? agreement.getTemplateVersion().getTemplate().getId()
                        : null;

        List<AgreementSection> templateSections = templateId != null
                ? sectionRepository.findByTemplateIdOrderByDisplayOrderAsc(templateId)
                : sectionRepository.findAll();
        List<AgreementFillSectionResponse> sections = templateSections.stream()
                .filter(AgreementSection::isVisible)
                .sorted(Comparator.comparing(
                        section -> section.getDisplayOrder() != null ? section.getDisplayOrder() : Integer.MAX_VALUE))
                .map(section -> mapToFillSectionResponse(section, stagePermission, userId, valuesByPlaceholderId,
                        templateId))
                .filter(section -> !section.getPlaceholders().isEmpty())
                .collect(Collectors.toList());

        response.setSections(sections);
        return response;
    }

    private AgreementFillSectionResponse mapToFillSectionResponse(
            AgreementSection section,
            PayrollPermissionCode stagePermission,
            Long userId,
            Map<Long, String> valuesByPlaceholderId,
            Long templateId) {
        PayrollPermissionCode sectionPermission = parsePermission(section.getPermissionRequired());

        AgreementFillSectionResponse response = new AgreementFillSectionResponse();
        response.setId(section.getId());
        response.setName(section.getName());
        response.setDescription(null);
        response.setPermissionRequired(section.getPermissionRequired());
        response.setCanEdit(section.isEditable()
                && sectionPermission != null
                && sectionPermission.equals(stagePermission)
                && hasPermission(userId, sectionPermission));

        List<AgreementFillPlaceholderResponse> placeholders = placeholderRepository.findBySectionsId(section.getId())
                .stream()
                .filter(AgreementPlaceholder::isActive)
                .filter(p -> templateId == null
                        || (p.getTemplate() != null && p.getTemplate().getId().equals(templateId)))
                .sorted(Comparator
                        .comparing(placeholder -> placeholder.getDisplayOrder() != null ? placeholder.getDisplayOrder()
                                : Integer.MAX_VALUE))
                .map(placeholder -> mapToFillPlaceholderResponse(placeholder, response.isCanEdit(), userId,
                        valuesByPlaceholderId))
                .collect(Collectors.toList());

        response.setPlaceholders(placeholders);
        return response;
    }

    private AgreementFillPlaceholderResponse mapToFillPlaceholderResponse(
            AgreementPlaceholder placeholder,
            boolean sectionCanEdit,
            Long userId,
            Map<Long, String> valuesByPlaceholderId) {
        AgreementFillPlaceholderResponse response = new AgreementFillPlaceholderResponse();
        response.setId(placeholder.getId());
        response.setName(placeholder.getName());
        response.setDisplayName(placeholder.getDisplayName());
        response.setDataType(placeholder.getDataType());
        response.setInputType(placeholder.getInputType() != null ? placeholder.getInputType() : "TEXT");
        response.setLookupGroupCode(placeholder.getLookupGroupCode());
        response.setRequired(placeholder.isRequired());
        response.setPermissionRequired(placeholder.getPermissionRequired());
        response.setValue(valuesByPlaceholderId.get(placeholder.getId()));
        // Field is editable if the section is editable. A placeholder-level permission
        // only adds an EXTRA restriction (e.g., some fields only for admins within an
        // editable section). If no field permission is set, defer fully to the section.
        PayrollPermissionCode fieldPermission = parsePermission(placeholder.getPermissionRequired());
        boolean canEditField = sectionCanEdit && (fieldPermission == null || hasPermission(userId, fieldPermission));
        response.setCanEdit(canEditField);
        return response;
    }

    private boolean canSubmitAgreement(Agreement agreement, Long userId) {
        PayrollPermissionCode permission = getEffectiveStagePermission(agreement);
        return (USER_SECTION_PERMISSION.equals(permission) || ADMIN_SECTION_PERMISSION.equals(permission))
                && hasPermission(userId, permission);
    }

    private boolean canApproveAgreement(Agreement agreement, Long userId) {
        return CEO_SECTION_PERMISSION.equals(getEffectiveStagePermission(agreement))
                && hasPermission(userId, CEO_SECTION_PERMISSION);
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

    public boolean canOpenAgreement(Agreement agreement, Long userId) {
        if (agreement.getCreatedBy() != null && agreement.getCreatedBy().equals(userId)) {
            return true;
        }
        // CEO can access any agreement regardless of its current stage or status
        if (hasPermission(userId, CEO_SECTION_PERMISSION)) {
            return true;
        }
        PayrollPermissionCode permission = getEffectiveStagePermission(agreement);
        return permission != null && hasPermission(userId, permission);
    }

    private void ensureCanOpenAgreement(Agreement agreement, Long userId) {
        if (!canOpenAgreement(agreement, userId) && !canDownloadAgreement(agreement, userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "User cannot access this agreement");
        }
    }

    private String getPrimaryActionLabel(Agreement agreement, Long userId) {
        if (canDownloadAgreement(agreement, userId))
            return "Download Document";
        PayrollPermissionCode permission = getEffectiveStagePermission(agreement);
        if (USER_SECTION_PERMISSION.equals(permission) && hasPermission(userId, USER_SECTION_PERMISSION))
            return "Submit to CEO";
        if (ADMIN_SECTION_PERMISSION.equals(permission) && hasPermission(userId, ADMIN_SECTION_PERMISSION))
            return "Submit to CEO";
        if (CEO_SECTION_PERMISSION.equals(permission) && hasPermission(userId, CEO_SECTION_PERMISSION))
            return "Approve Agreement";
        return null;
    }

    private void generateFinalDocument(Agreement agreement) {
        AgreementTemplateVersion version = agreement.getTemplateVersion();
        if (version == null || version.getDocxFilePath() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Agreement has no uploaded DOCX template");
        }

        Map<String, String> textValuesByName = new HashMap<>();
        Map<String, String> mediaValuesByName = new HashMap<>();
        fieldValueRepository.findByAgreementId(agreement.getId()).forEach(fieldValue -> {
            if (fieldValue.getPlaceholder() != null) {
                AgreementPlaceholder placeholder = fieldValue.getPlaceholder();
                String value = fieldValue.getValue() != null ? fieldValue.getValue() : "";
                if (isMediaPlaceholder(placeholder)) {
                    mediaValuesByName.put(placeholder.getName(), value);
                } else {
                    textValuesByName.put(placeholder.getName(), value);
                }
            }
        });

        try {
            Path outputDir = Paths.get("uploads/agreements/generated");
            Files.createDirectories(outputDir);
            Path outputPath = outputDir.resolve("agreement_" + agreement.getId() + "_" + UUID.randomUUID() + ".docx");

            WordprocessingMLPackage wordPackage = WordprocessingMLPackage
                    .load(Paths.get(version.getDocxFilePath()).toFile());
            replaceTextPlaceholders(wordPackage, textValuesByName);
            replaceContentControlImages(wordPackage, mediaValuesByName);
            wordPackage.save(outputPath.toFile());

            Path pdfPath = outputPath.resolveSibling(outputPath.getFileName().toString().replace(".docx", ".pdf"));
            generatePdfFromDocx(outputPath, pdfPath);

            agreement.setGeneratedDocxPath(outputPath.toString());
            agreement.setGeneratedPdfPath(pdfPath.toString());
        } catch (Exception e) {
            System.err.println(
                    "AgreementInstanceService: Failed to generate final document for agreement " + agreement.getId());
            e.printStackTrace();
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Failed to generate final agreement document: " + e.getMessage(), e);
        }
    }

    private boolean isMediaPlaceholder(AgreementPlaceholder placeholder) {
        String dataType = placeholder.getDataType() != null ? placeholder.getDataType().trim().toUpperCase() : "";
        String inputType = placeholder.getInputType() != null ? placeholder.getInputType().trim().toUpperCase() : "";
        return "IMAGE".equals(dataType)
                || "SIGNATURE".equals(dataType)
                || "FILE_UPLOAD".equals(inputType)
                || "SIGNATURE_PAD".equals(inputType);
    }

    private void replaceTextPlaceholders(
            WordprocessingMLPackage wordPackage,
            Map<String, String> valuesByName) throws Exception {

        @SuppressWarnings("unchecked")
        List<Object> paragraphs = wordPackage.getMainDocumentPart()
                .getJAXBNodesViaXPath("//w:p", true);

        for (Object paragraphObject : paragraphs) {

            Object unwrapped = XmlUtils.unwrap(paragraphObject);

            if (!(unwrapped instanceof P paragraph)) {
                continue;
            }

            List<Text> textNodes = new ArrayList<>();
            collectTextNodes(paragraph, textNodes);

            if (textNodes.isEmpty()) {
                continue;
            }

            /*
             * Build the complete visible text of the paragraph.
             *
             * Word can split:
             *
             * {{employee_name}}
             *
             * into:
             *
             * Run 1 -> {{employee_
             * Run 2 -> name}}
             *
             * so we first work with the combined text.
             */
            String original = textNodes.stream()
                    .map(text -> text.getValue() != null
                            ? text.getValue()
                            : "")
                    .collect(Collectors.joining());

            if (!original.contains("{{")) {
                continue;
            }

            String replaced = original;

            for (Map.Entry<String, String> entry : valuesByName.entrySet()) {

                String placeholder = "{{" + entry.getKey() + "}}";

                String value = entry.getValue() != null
                        ? entry.getValue()
                        : "";

                replaced = replaced.replace(placeholder, value);
            }

            if (original.equals(replaced)) {
                continue;
            }

            /*
             * IMPORTANT:
             *
             * Do NOT clear paragraph.getContent().
             *
             * Instead, distribute the replaced text back into
             * the existing Text nodes so their parent R/RPr
             * formatting remains intact.
             */
            replaceTextNodesPreservingFormatting(
                    textNodes,
                    original,
                    replaced);
        }
    }

    private void replaceTextNodesPreservingFormatting(
            List<Text> textNodes,
            String original,
            String replaced) {

        if (textNodes.isEmpty()) {
            return;
        }

        /*
         * If the entire paragraph is represented by one Text node,
         * this is the simplest and safest case.
         *
         * The existing R and RPr remain untouched.
         */
        if (textNodes.size() == 1) {

            textNodes.get(0).setValue(replaced);

            return;
        }

        /*
         * We need to determine which original characters belong
         * to which Text node.
         */
        int originalPosition = 0;
        int replacementPosition = 0;

        /*
         * Find the first actual change between original and replaced.
         */
        int prefixLength = 0;

        while (prefixLength < original.length()
                && prefixLength < replaced.length()
                && original.charAt(prefixLength) == replaced.charAt(prefixLength)) {
            prefixLength++;
        }

        /*
         * Find the common suffix.
         */
        int originalSuffix = original.length();
        int replacedSuffix = replaced.length();

        while (originalSuffix > prefixLength
                && replacedSuffix > prefixLength
                && original.charAt(originalSuffix - 1) == replaced.charAt(replacedSuffix - 1)) {
            originalSuffix--;
            replacedSuffix--;
        }

        String replacementMiddle = replaced.substring(prefixLength, replacedSuffix);

        int changeStart = prefixLength;
        int changeEnd = originalSuffix;

        /*
         * Find the Text node containing the beginning
         * of the changed region.
         */
        int currentStart = 0;

        Text startNode = null;
        Text endNode = null;

        for (Text textNode : textNodes) {

            String value = textNode.getValue() != null
                    ? textNode.getValue()
                    : "";

            int currentEnd = currentStart + value.length();

            if (startNode == null
                    && changeStart >= currentStart
                    && changeStart <= currentEnd) {
                startNode = textNode;
            }

            if (changeEnd >= currentStart
                    && changeEnd <= currentEnd) {
                endNode = textNode;
                break;
            }

            currentStart = currentEnd;
        }

        /*
         * Fallback.
         *
         * If something unusual happened, modify only the first
         * Text node instead of destroying the paragraph.
         */
        if (startNode == null) {
            textNodes.get(0).setValue(replaced);
            return;
        }

        if (endNode == null) {
            endNode = startNode;
        }

        /*
         * Rebuild the text values while keeping their original
         * runs and run properties.
         */
        currentStart = 0;

        boolean insertedReplacement = false;

        for (Text textNode : textNodes) {

            String value = textNode.getValue() != null
                    ? textNode.getValue()
                    : "";

            int currentEnd = currentStart + value.length();

            /*
             * Completely before changed area.
             */
            if (currentEnd <= changeStart) {
                currentStart = currentEnd;
                continue;
            }

            /*
             * Completely after changed area.
             */
            if (currentStart >= changeEnd) {

                if (!insertedReplacement) {
                    textNode.setValue(replacementMiddle);
                    insertedReplacement = true;
                }

                currentStart = currentEnd;
                continue;
            }

            /*
             * This node overlaps the changed region.
             */

            StringBuilder newValue = new StringBuilder();

            /*
             * Keep text before placeholder.
             */
            if (currentStart < changeStart) {

                int localEnd = Math.min(
                        changeStart - currentStart,
                        value.length());

                newValue.append(
                        value.substring(0, localEnd));
            }

            /*
             * Insert replacement exactly once.
             */
            if (!insertedReplacement) {

                newValue.append(replacementMiddle);

                insertedReplacement = true;
            }

            /*
             * Keep text after placeholder.
             */
            if (currentEnd > changeEnd) {

                int localStart = Math.max(
                        changeEnd - currentStart,
                        0);

                if (localStart < value.length()) {

                    newValue.append(
                            value.substring(localStart));
                }
            }

            textNode.setValue(newValue.toString());

            currentStart = currentEnd;
        }
    }

    private void replaceContentControlImages(WordprocessingMLPackage wordPackage, Map<String, String> mediaValuesByName)
            throws Exception {
        if (mediaValuesByName.isEmpty()) {
            return;
        }

        @SuppressWarnings("unchecked")
        List<Object> contentControls = wordPackage.getMainDocumentPart().getJAXBNodesViaXPath("//w:sdt", false);
        for (Object contentControlObject : contentControls) {
            Object unwrapped = XmlUtils.unwrap(contentControlObject);
            if (!(unwrapped instanceof SdtElement sdt)) {
                continue;
            }

            String bindingName = resolveContentControlBindingName(sdt, mediaValuesByName);
            if (bindingName == null) {
                continue;
            }

            byte[] imageBytes = decodeDataUrl(mediaValuesByName.get(bindingName));
            if (imageBytes.length == 0) {
                continue;
            }

            replaceContentControlWithImage(wordPackage, sdt, bindingName, imageBytes);
        }
    }

    private String resolveContentControlBindingName(SdtElement sdt, Map<String, String> mediaValuesByName) {
        if (sdt.getSdtPr() == null) {
            return null;
        }

        String tagName = null;
        String aliasName = null;

        Tag tag = sdt.getSdtPr().getTag();
        if (tag != null && tag.getVal() != null && !tag.getVal().isBlank()) {
            tagName = tag.getVal().trim();
        }

        for (Object o : sdt.getSdtPr().getRPrOrAliasOrLock()) {
            Object unwrapped = XmlUtils.unwrap(o);
            if (unwrapped instanceof org.docx4j.wml.SdtPr.Alias alias) {
                if (alias.getVal() != null && !alias.getVal().isBlank()) {
                    aliasName = alias.getVal().trim();
                }
            }
        }

        if (tagName != null && mediaValuesByName.containsKey(tagName)) {
            return tagName;
        }
        if (aliasName != null && mediaValuesByName.containsKey(aliasName)) {
            return aliasName;
        }
        if (tagName != null) {
            return tagName;
        }
        if (aliasName != null) {
            return aliasName;
        }
        return null;
    }

    private void replaceContentControlWithImage(
            WordprocessingMLPackage wordPackage,
            SdtElement sdt,
            String placeholderName,
            byte[] imageBytes) throws Exception {
        List<CTBlip> blips = findEmbeddedBlips(sdt);

        BinaryPartAbstractImage imagePart = BinaryPartAbstractImage.createImagePart(
                wordPackage,
                wordPackage.getMainDocumentPart(),
                imageBytes);
        Relationship relationship = wordPackage.getMainDocumentPart().getRelationshipsPart()
                .getRel(imagePart.getPartName());
        if (relationship == null) {
            relationship = wordPackage.getMainDocumentPart().addTargetPart(imagePart);
        }
        String relId = relationship.getId();

        if (!blips.isEmpty()) {
            for (CTBlip blip : blips) {
                blip.setEmbed(relId);
            }
            return;
        }

        long[] extent = readContentControlImageExtent(sdt);
        long widthEmu = extent[0] > 0 ? extent[0] : DEFAULT_IMAGE_WIDTH_EMU;
        long heightEmu = extent[1] > 0 ? extent[1] : Math.round(widthEmu * 0.75);
        int id1 = (int) (Math.random() * 100000) + 10000;
        int id2 = (int) (Math.random() * 100000) + 10000;
        Inline inline = imagePart.createImageInline(
                placeholderName,
                placeholderName,
                id1,
                id2,
                widthEmu,
                true);
        if (inline.getExtent() != null) {
            inline.getExtent().setCy(heightEmu);
        }

        ObjectFactory factory = new ObjectFactory();
        Drawing drawing = factory.createDrawing();
        drawing.getAnchorOrInline().add(inline);

        R run = factory.createR();
        run.getContent().add(drawing);
        insertRunIntoContentControl(sdt, run, factory);
    }

    private List<CTBlip> findEmbeddedBlips(SdtElement sdt) {
        List<CTBlip> blips = new ArrayList<>();
        TraversalUtil.visit(sdt, new TraversalUtil.CallbackImpl() {
            @Override
            public List<Object> apply(Object node) {
                Object unwrapped = XmlUtils.unwrap(node);
                if (unwrapped instanceof CTBlip blip && blip.getEmbed() != null) {
                    blips.add(blip);
                }
                return null;
            }
        });
        return blips;
    }

    private long[] readContentControlImageExtent(SdtElement sdt) {
        Matcher matcher = Pattern.compile("wp:extent cx=\"(\\d+)\" cy=\"(\\d+)\"")
                .matcher(XmlUtils.marshaltoString(sdt));
        if (matcher.find()) {
            return new long[] { Long.parseLong(matcher.group(1)), Long.parseLong(matcher.group(2)) };
        }
        return new long[] { 0, 0 };
    }

    private void insertRunIntoContentControl(SdtElement sdt, R run, ObjectFactory factory) {
        if (sdt.getSdtContent() == null) {
            return;
        }
        List<Object> content = sdt.getSdtContent().getContent();
        if (content.isEmpty()) {
            P paragraph = factory.createP();
            paragraph.getContent().add(run);
            content.add(paragraph);
            return;
        }

        Object first = XmlUtils.unwrap(content.get(0));
        if (first instanceof R existingRun) {
            existingRun.getContent().clear();
            existingRun.getContent().addAll(run.getContent());
        } else if (first instanceof P paragraph) {
            paragraph.getContent().clear();
            paragraph.getContent().add(run);
        } else if (first instanceof Tc tc) {
            P paragraph = null;
            for (Object tcChild : tc.getContent()) {
                if (XmlUtils.unwrap(tcChild) instanceof P found) {
                    paragraph = found;
                    break;
                }
            }
            if (paragraph == null) {
                paragraph = factory.createP();
                tc.getContent().add(paragraph);
            }
            paragraph.getContent().clear();
            paragraph.getContent().add(run);
        } else {
            content.add(0, run);
        }
    }

    private byte[] decodeDataUrl(String value) {
        if (value == null || value.isBlank()) {
            return new byte[0];
        }
        String trimmed = value.trim();
        int commaIndex = trimmed.indexOf(',');
        String base64 = commaIndex >= 0 ? trimmed.substring(commaIndex + 1) : trimmed;
        try {
            return Base64.getDecoder().decode(base64.getBytes(StandardCharsets.UTF_8));
        } catch (IllegalArgumentException e) {
            return new byte[0];
        }
    }

    private void collectTextNodes(Object node, List<Text> textNodes) {
        Object unwrapped = XmlUtils.unwrap(node);
        if (unwrapped instanceof Text text) {
            textNodes.add(text);
            return;
        }
        if (unwrapped instanceof ContentAccessor contentAccessor) {
            for (Object child : contentAccessor.getContent()) {
                collectTextNodes(child, textNodes);
            }
        }
    }

    private void notifyUsersForCurrentStage(Agreement agreement) {
        PayrollPermissionCode permission = getEffectiveStagePermission(agreement);
        if (permission == null)
            return;
        List<UserPermission> userPermissions = userPermissionRepository.findByPermissionCode(permission);
        for (UserPermission userPermission : userPermissions) {
            try {
                webPushService.sendPush(
                        userPermission.getUser().getId(),
                        "Agreement Action Required",
                        "An agreement requires your attention in stage: " + getEffectiveStageName(agreement),
                        "/agreements/admin/list");
            } catch (Exception ignored) {
                // Notification failures should not block workflow transitions.
            }
        }
    }

    private void logAction(Agreement agreement, Long userId, String action, String comments) {
        AgreementAudit audit = new AgreementAudit();
        audit.setAgreementId(agreement.getId());
        audit.setTemplateId(getTemplateId(agreement));
        audit.setUserId(userId);
        audit.setAction(action);
        audit.setEntityType("WORKFLOW");
        if (comments != null) {
            audit.setNewValue(comments);
        }
        auditRepository.save(audit);
    }

    private Long getTemplateId(Agreement agreement) {
        return agreement.getTemplateVersion() != null && agreement.getTemplateVersion().getTemplate() != null
                ? agreement.getTemplateVersion().getTemplate().getId()
                : null;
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

    private void requirePermission(Long userId, PayrollPermissionCode permission) {
        if (!hasPermission(userId, permission)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Missing agreement permission: " + permission.name());
        }
    }

    private void requireAnyPermission(Long userId, PayrollPermissionCode... permissions) {
        for (PayrollPermissionCode permission : permissions) {
            if (hasPermission(userId, permission)) {
                return;
            }
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing agreement permission");
    }

    private boolean hasPermission(Long userId, PayrollPermissionCode permission) {
        return permission != null && userPermissionRepository.existsByUserIdAndPermissionCode(userId, permission);
    }
}
