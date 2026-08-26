package com.captain.requestservice.controller.Careers;

import com.captain.requestservice.dto.careers.CareerFolderDto;
import com.captain.requestservice.service.UserService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import com.captain.requestservice.dto.careers.CareersDto.*;
import com.captain.requestservice.service.careers.CareerService;

import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/careers")
@RequiredArgsConstructor
public class CareersController {
    private final CareerService careerService;
    private final UserService userService;

    // ─── Public endpoints (no auth required) ─────────────────────────────────

    @GetMapping("/positions")
    public ResponseEntity<List<CareerPositionsDto>> getAllPositions() {
        return ResponseEntity.ok(careerService.getAllPositions());
    }

    @GetMapping("/countries")
    public ResponseEntity<List<CountryDto>> getAllCountries() {
        return ResponseEntity.ok(careerService.getAllCountries());
    }

    @GetMapping("/states")
    public ResponseEntity<List<StateDto>> getAllStates(@RequestParam Long countryId) {
        return ResponseEntity.ok(careerService.getAllStates(countryId));
    }

    @GetMapping("/languages")
    public ResponseEntity<List<LanguageDto>> getAllLanguages() {
        return ResponseEntity.ok(careerService.getAllLanguages());
    }

    /**
     * Public submit endpoint — no authentication required.
     * Accepts multipart/form-data so files (photo, iqama, CV) can be uploaded.
     */
    @PostMapping(value = "/apply", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<CareerApplicationResponse> apply(
            @RequestPart("data") CareerApplicationRequest request,
            @RequestPart(value = "photo", required = false) MultipartFile photo,
            @RequestPart(value = "iqamaPhoto", required = false) MultipartFile iqamaPhoto,
            @RequestPart(value = "cv", required = false) MultipartFile cv,
            @RequestPart(value = "humanVerImg", required = false) MultipartFile humanVerImg) {

        return ResponseEntity.ok(careerService.submitApplication(request, photo, iqamaPhoto, cv, humanVerImg));
    }

    // ─── Management endpoints (require CAREER_MANAGEMENT permission — enforced via
    // JWT) ──

    /**
     * Dashboard: returns stats + filtered applicant list.
     * All params are optional; omitting them returns all applications.
     */
    @GetMapping("/management/dashboard")
    public ResponseEntity<CareerManagementDashboard> getDashboard(
            @RequestParam(required = false) List<String> language,
            @RequestParam(required = false) List<String> country,
            @RequestParam(required = false) List<String> state,
            @RequestParam(required = false) List<String> position,
            @RequestParam(required = false) List<String> zodiacSign,
            @RequestParam(required = false) List<String> gender,
            @RequestParam(required = false) List<String> carAvailable,
            @RequestParam(required = false) List<String> folderId,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {

        return ResponseEntity.ok(
                careerService.getManagementDashboard(language, country, state, position, zodiacSign, gender,
                        carAvailable, folderId, search, sortBy, sortDir, page, size, getCurrentUserId()));
    }

    // ─── Lookup create endpoints ──────────────────────────────────────────────

    @PostMapping("/management/countries")
    public ResponseEntity<CountryDto> createCountry(@RequestBody CountryCreateRequest request) {
        return ResponseEntity.ok(careerService.createCountry(request));
    }

    @PutMapping("/management/countries/{id}")
    public ResponseEntity<CountryDto> updateCountry(@PathVariable Long id, @RequestBody CountryCreateRequest request) {
        return ResponseEntity.ok(careerService.updateCountry(id, request));
    }

    @PostMapping("/management/states")
    public ResponseEntity<StateDto> createState(@RequestBody StateCreateRequest request) {
        return ResponseEntity.ok(careerService.createState(request));
    }

    @PutMapping("/management/states/{id}")
    public ResponseEntity<StateDto> updateState(@PathVariable Long id, @RequestBody StateCreateRequest request) {
        return ResponseEntity.ok(careerService.updateState(id, request));
    }

    @PostMapping("/management/languages")
    public ResponseEntity<LanguageDto> createLanguage(@RequestBody LanguageCreateRequest request) {
        return ResponseEntity.ok(careerService.createLanguage(request));
    }

    @PutMapping("/management/languages/{id}")
    public ResponseEntity<LanguageDto> updateLanguage(@PathVariable Long id,
            @RequestBody LanguageCreateRequest request) {
        return ResponseEntity.ok(careerService.updateLanguage(id, request));
    }

    @PostMapping("/management/positions")
    public ResponseEntity<CareerPositionsDto> createPosition(@RequestBody PositionCreateRequest request) {
        return ResponseEntity.ok(careerService.createPosition(request));
    }

    @PutMapping("/management/positions/{id}")
    public ResponseEntity<CareerPositionsDto> updatePosition(@PathVariable Long id,
            @RequestBody PositionCreateRequest request) {
        return ResponseEntity.ok(careerService.updatePosition(id, request));
    }

    @DeleteMapping("/management/applications/{id}")
    public ResponseEntity<Void> deleteApplication(@PathVariable Long id) {
        careerService.deleteApplication(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/management/applications/{id}/remarks")
    public ResponseEntity<CareerApplicationManagementDto> addRemark(
            @PathVariable Long id,
            @RequestBody AddCareerRemarkRequest request) {
        return ResponseEntity.ok(careerService.addApplicationRemark(id, getCurrentUserId(), request));
    }

    // ─── Folder endpoints ─────────────────────────────────────────────────────

    @GetMapping("/management/folders")
    public ResponseEntity<List<CareerFolderDto>> getAllFolders() {
        return ResponseEntity.ok(careerService.getAllFolders());
    }

    @PostMapping("/management/folders")
    public ResponseEntity<CareerFolderDto> createFolder(@RequestBody CareerFolderDto request) {
        return ResponseEntity.ok(careerService.createFolder(request));
    }

    @PutMapping("/management/folders/{id}")
    public ResponseEntity<CareerFolderDto> updateFolder(@PathVariable Long id, @RequestBody CareerFolderDto request) {
        return ResponseEntity.ok(careerService.updateFolder(id, request));
    }

    @PutMapping("/management/applications/{id}/folder/{folderId}")
    public ResponseEntity<Void> assignToFolder(@PathVariable Long id, @PathVariable Long folderId) {
        careerService.assignToFolder(id, folderId);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/management/applications/{id}/bin")
    public ResponseEntity<Void> moveToBin(@PathVariable Long id) {
        careerService.moveToBin(id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/management/folders/{id}")
    public ResponseEntity<Void> deleteFolder(@PathVariable Long id) {
        careerService.deleteFolder(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/management/users-with-career-access")
    public ResponseEntity<List<UserWithCareerAccessDto>> getUsersWithCareerAccess() {
        return ResponseEntity.ok(careerService.getUsersWithCareerAccess());
    }

    private Long getCurrentUserId() {
        Object details = SecurityContextHolder.getContext().getAuthentication().getDetails();
        if (details instanceof Map) {
            Long userId = (Long) ((Map<?, ?>) details).get("userId");
            if (userId != null)
                return userId;
        }

        String username = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return userService.findByName(username).getId();
    }

    @PostMapping("/management/folders/{folderId}/assign-users")
    public ResponseEntity<Void> assignFolderToUsers(
            @PathVariable Long folderId,
            @RequestBody FolderAssignmentRequest request) {
        careerService.assignFolderToUsers(folderId, request.getUserIds());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/management/folders/{folderId}/users")
    public ResponseEntity<FolderUsersResponse> getFolderUsers(@PathVariable Long folderId) {
        return ResponseEntity.ok(careerService.getFolderUsers(folderId));
    }

    @GetMapping("/management/my-folders")
    public ResponseEntity<List<CareerFolderDto>> getMyFolders() {
        return ResponseEntity.ok(careerService.getFoldersForUser(getCurrentUserId()));
    }
}
