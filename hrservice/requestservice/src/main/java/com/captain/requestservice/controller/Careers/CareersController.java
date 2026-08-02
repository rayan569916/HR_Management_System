package com.captain.requestservice.controller.Careers;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import com.captain.requestservice.dto.careers.CareersDto.*;
import com.captain.requestservice.service.careers.CareerService;

import java.util.List;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/careers")
@RequiredArgsConstructor
public class CareersController {
    private final CareerService careerService;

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
            @RequestPart(value = "photo",      required = false) MultipartFile photo,
            @RequestPart(value = "iqamaPhoto", required = false) MultipartFile iqamaPhoto,
            @RequestPart(value = "cv",         required = false) MultipartFile cv,
            @RequestPart(value = "humanVerImg", required = false) MultipartFile humanVerImg) {

        return ResponseEntity.ok(careerService.submitApplication(request, photo, iqamaPhoto, cv, humanVerImg));
    }

    // ─── Management endpoints (require CAREER_MANAGEMENT permission — enforced via JWT) ──

    /**
     * Dashboard: returns stats + filtered applicant list.
     * All params are optional; omitting them returns all applications.
     */
    @GetMapping("/management/dashboard")
    public ResponseEntity<CareerManagementDashboard> getDashboard(
            @RequestParam(required = false) String language,
            @RequestParam(required = false) String country,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) String position,
            @RequestParam(required = false) String zodiacSign) {

        return ResponseEntity.ok(
                careerService.getManagementDashboard(language, country, state, position, zodiacSign));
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
    public ResponseEntity<LanguageDto> updateLanguage(@PathVariable Long id, @RequestBody LanguageCreateRequest request) {
        return ResponseEntity.ok(careerService.updateLanguage(id, request));
    }

    @PostMapping("/management/positions")
    public ResponseEntity<CareerPositionsDto> createPosition(@RequestBody PositionCreateRequest request) {
        return ResponseEntity.ok(careerService.createPosition(request));
    }

    @PutMapping("/management/positions/{id}")
    public ResponseEntity<CareerPositionsDto> updatePosition(@PathVariable Long id, @RequestBody PositionCreateRequest request) {
        return ResponseEntity.ok(careerService.updatePosition(id, request));
    }

    @DeleteMapping("/management/applications/{id}")
    public ResponseEntity<Void> deleteApplication(@PathVariable Long id) {
        careerService.deleteApplication(id);
        return ResponseEntity.noContent().build();
    }
}
