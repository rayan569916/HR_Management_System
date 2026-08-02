package com.captain.requestservice.service.careers;

import com.captain.requestservice.dto.careers.CareersDto.*;
import com.captain.requestservice.entity.careers.CareerApplication;
import com.captain.requestservice.entity.careers.CareerPositions;
import com.captain.requestservice.entity.careers.Country;
import com.captain.requestservice.entity.careers.Language;
import com.captain.requestservice.entity.careers.State;
import com.captain.requestservice.repository.careers.CareerApplicationRepository;
import com.captain.requestservice.repository.careers.CareerPositionsRepository;
import com.captain.requestservice.repository.careers.CountryRepository;
import com.captain.requestservice.repository.careers.LanguageRepository;
import com.captain.requestservice.repository.careers.StateRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CareerServiceImpl implements CareerService {

    private final CareerPositionsRepository careerPositionsRepository;
    private final CountryRepository countryRepository;
    private final LanguageRepository languageRepository;
    private final StateRepository stateRepository;
    private final CareerApplicationRepository careerApplicationRepository;

    private static final String UPLOAD_DIR = "uploads/careers/";

    @Override
    public List<CareerPositionsDto> getAllPositions() {
        return careerPositionsRepository.findAll().stream()
                .map(this::mapToCareerPositionsDto).collect(Collectors.toList());
    }

    @Override
    public List<CountryDto> getAllCountries() {
        return countryRepository.findAll().stream()
                .map(this::mapToCountryDto).collect(Collectors.toList());
    }

    @Override
    public List<StateDto> getAllStates(Long countryId) {
        return stateRepository.findByCountryId(countryId).stream()
                .map(this::mapToStateDto).collect(Collectors.toList());
    }

    @Override
    public List<LanguageDto> getAllLanguages() {
        return languageRepository.findAll().stream()
                .map(this::mapToLanguageDto).collect(Collectors.toList());
    }

    @Override
    public CareerManagementDashboard getManagementDashboard(String language,
                                                           String country,
                                                           String state,
                                                           String position,
                                                           String zodiacSign) {
        Specification<CareerApplication> spec = buildApplicationFilter(language, country, state, position);
        List<CareerApplicationManagementDto> applications = careerApplicationRepository.findAll(spec).stream()
                .map(this::mapToManagementDto)
                .filter(dto -> isBlank(zodiacSign) || zodiacSign.equalsIgnoreCase(dto.getZodiacSign()))
                .collect(Collectors.toList());

        CareerManagementDashboard dashboard = new CareerManagementDashboard();
        dashboard.setTotalRequests(careerApplicationRepository.count());
        dashboard.setFilteredRequests(applications.size());
        dashboard.setApplications(applications);
        return dashboard;
    }

    @Override
    public CountryDto createCountry(CountryCreateRequest request) {
        Country country = new Country();
        country.setName(request.getName());
        country.setCode(request.getCode());
        country.setFlag(request.getFlag());
        return mapToCountryDto(countryRepository.save(country));
    }

    @Override
    public StateDto createState(StateCreateRequest request) {
        Country country = countryRepository.findById(request.getCountryId())
                .orElseThrow(() -> new RuntimeException("Country not found"));

        State state = new State();
        state.setName(request.getName());
        state.setCountry(country);
        return mapToStateDto(stateRepository.save(state));
    }

    @Override
    public LanguageDto createLanguage(LanguageCreateRequest request) {
        Language language = new Language();
        language.setName(request.getName());
        return mapToLanguageDto(languageRepository.save(language));
    }

    @Override
    public CareerPositionsDto createPosition(PositionCreateRequest request) {
        CareerPositions position = CareerPositions.builder()
                .positionName(request.getPositionName())
                .positionType(isBlank(request.getPositionType()) ? "General" : request.getPositionType())
                .status(isBlank(request.getStatus()) ? "ACTIVE" : request.getStatus())
                .build();
        return mapToCareerPositionsDto(careerPositionsRepository.save(position));
    }

    @Override
    public CountryDto updateCountry(Long id, CountryCreateRequest request) {
        Country country = countryRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Country not found"));
        country.setName(request.getName());
        country.setCode(request.getCode());
        country.setFlag(request.getFlag());
        return mapToCountryDto(countryRepository.save(country));
    }

    @Override
    public StateDto updateState(Long id, StateCreateRequest request) {
        State state = stateRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("State not found"));
        Country country = countryRepository.findById(request.getCountryId())
                .orElseThrow(() -> new RuntimeException("Country not found"));
        state.setName(request.getName());
        state.setCountry(country);
        return mapToStateDto(stateRepository.save(state));
    }

    @Override
    public LanguageDto updateLanguage(Long id, LanguageCreateRequest request) {
        Language language = languageRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Language not found"));
        language.setName(request.getName());
        return mapToLanguageDto(languageRepository.save(language));
    }

    @Override
    public CareerPositionsDto updatePosition(Long id, PositionCreateRequest request) {
        CareerPositions position = careerPositionsRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Position not found"));
        position.setPositionName(request.getPositionName());
        position.setPositionType(isBlank(request.getPositionType()) ? "General" : request.getPositionType());
        position.setStatus(isBlank(request.getStatus()) ? "ACTIVE" : request.getStatus());
        return mapToCareerPositionsDto(careerPositionsRepository.save(position));
    }

    @Override
    public CareerApplicationResponse submitApplication(CareerApplicationRequest request,
                                                       MultipartFile photo,
                                                       MultipartFile iqamaPhoto,
                                                       MultipartFile cv,
                                                       MultipartFile humanVerImg) {
        String photoPath = saveFile(photo,      "photo_");
        String iqamaPath = saveFile(iqamaPhoto, "iqama_");
        String cvPath    = saveFile(cv,          "cv_");
        String humanVerImgPath = saveFile(humanVerImg, "humanVerImg_");

        CareerApplication application = CareerApplication.builder()
                .fullName(request.getFullName())
                .email(request.getEmail())
                .phone1(request.getPhone1())
                .phone2(request.getPhone2())
                .whatsapp(request.getWhatsapp())
                .currentLocation(request.getCurrentLocation())
                .country(request.getCountry())
                .state(request.getState())
                .realDob(request.getRealDob())
                .legalDob(request.getLegalDob())
                .salaryExpectation(request.getSalaryExpectation())
                .lastSalarySar(request.getLastSalarySar())
                .yearsExperienceSaudi(request.getYearsExperienceSaudi())
                .carAvailable(request.getCarAvailable())
                .carType(request.getCarType())
                .gender(request.getGender())
                .positionsInterestedIn(request.getPositionsInterestedIn() != null
                        ? String.join(",", request.getPositionsInterestedIn()) : null)
                .languagesKnown(request.getLanguagesKnown() != null
                        ? String.join(",", request.getLanguagesKnown()) : null)
                .photoPath(photoPath)
                .iqamaPhotoPath(iqamaPath)
                .cvPath(cvPath)
                .humanVerImgPath(humanVerImgPath)
                .status("PENDING")
                .build();

        CareerApplication saved = careerApplicationRepository.save(application);

        CareerApplicationResponse response = new CareerApplicationResponse();
        response.setId(saved.getId());
        response.setStatus(saved.getStatus());
        response.setMessage("Application submitted successfully. We will contact you soon.");
        return response;
    }

    // ─── File storage helper ─────────────────────────────────────────────────────

    private String saveFile(MultipartFile file, String prefix) {
        if (file == null || file.isEmpty()) return null;
        try {
            Path dir = Paths.get(UPLOAD_DIR).toAbsolutePath();
            Files.createDirectories(dir);
            String fileName = prefix + UUID.randomUUID() + "_" + file.getOriginalFilename();
            Path target = dir.resolve(fileName);
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
            return UPLOAD_DIR + fileName;
        } catch (IOException e) {
            throw new RuntimeException("Failed to save file: " + file.getOriginalFilename(), e);
        }
    }

    private Specification<CareerApplication> buildApplicationFilter(
            String language, String country, String state, String position) {
        return (root, query, cb) -> {
            var predicates = new java.util.ArrayList<jakarta.persistence.criteria.Predicate>();
            if (!isBlank(country)) {
                predicates.add(cb.like(cb.lower(root.get("country")), "%" + country.toLowerCase() + "%"));
            }
            if (!isBlank(state)) {
                predicates.add(cb.like(cb.lower(root.get("state")), "%" + state.toLowerCase() + "%"));
            }
            if (!isBlank(language)) {
                predicates.add(cb.like(cb.lower(root.get("languagesKnown")), "%" + language.toLowerCase() + "%"));
            }
            if (!isBlank(position)) {
                predicates.add(cb.like(cb.lower(root.get("positionsInterestedIn")), "%" + position.toLowerCase() + "%"));
            }
            return cb.and(predicates.toArray(new jakarta.persistence.criteria.Predicate[0]));
        };
    }

    private CareerApplicationManagementDto mapToManagementDto(CareerApplication app) {
        CareerApplicationManagementDto dto = new CareerApplicationManagementDto();
        dto.setId(app.getId());
        dto.setFullName(app.getFullName());
        dto.setEmail(app.getEmail());
        dto.setPhone1(app.getPhone1());
        dto.setCountry(app.getCountry());
        dto.setState(app.getState());
        dto.setRealDob(app.getRealDob());
        dto.setLegalDob(app.getLegalDob());
        dto.setSalaryExpectation(app.getSalaryExpectation());
        dto.setLastSalarySar(app.getLastSalarySar());
        dto.setYearsExperienceSaudi(app.getYearsExperienceSaudi());
        dto.setCarAvailable(app.getCarAvailable());
        dto.setCarType(app.getCarType());
        dto.setPhotoPath(toPublicCareerImagePath(app.getPhotoPath()));
        dto.setIqamaPhotoPath(toPublicCareerImagePath(app.getIqamaPhotoPath()));
        dto.setHumanVerImgPath(toPublicCareerImagePath(app.getHumanVerImgPath()));
        dto.setCvPath(toPublicCareerImagePath(app.getCvPath()));
        dto.setStatus(app.getStatus());
        dto.setSubmittedAt(app.getSubmittedAt() != null ? app.getSubmittedAt().toString() : null);
        // Split comma-separated stored lists back into List<String>
        dto.setPositionsInterestedIn(
            app.getPositionsInterestedIn() != null
                ? Arrays.asList(app.getPositionsInterestedIn().split(","))
                : Collections.emptyList());
        dto.setLanguagesKnown(
            app.getLanguagesKnown() != null
                ? Arrays.asList(app.getLanguagesKnown().split(","))
                : Collections.emptyList());
        // Compute zodiac from realDob
        dto.setZodiacSign(computeZodiac(app.getRealDob()));
        return dto;
    }

    private String toPublicCareerImagePath(String storedPath) {
        if (isBlank(storedPath)) return null;
        String normalized = storedPath.replace("\\", "/");
        int fileNameStart = normalized.lastIndexOf('/');
        String fileName = fileNameStart >= 0 ? normalized.substring(fileNameStart + 1) : normalized;
        return "/public/images/careers/" + fileName;
    }

    /**
     * Calculates the Western zodiac sign from a date string (yyyy-MM-dd).
     * Returns an empty string if the date cannot be parsed.
     */
    private String computeZodiac(String dateStr) {
        if (isBlank(dateStr)) return "";
        try {
            LocalDate date = LocalDate.parse(dateStr);
            int month = date.getMonthValue();
            int day   = date.getDayOfMonth();
            if ((month == 1 && day >= 20) || (month == 2 && day <= 18))  return "Aquarius";
            if ((month == 2 && day >= 19) || (month == 3 && day <= 20))  return "Pisces";
            if ((month == 3 && day >= 21) || (month == 4 && day <= 19))  return "Aries";
            if ((month == 4 && day >= 20) || (month == 5 && day <= 20))  return "Taurus";
            if ((month == 5 && day >= 21) || (month == 6 && day <= 20))  return "Gemini";
            if ((month == 6 && day >= 21) || (month == 7 && day <= 22))  return "Cancer";
            if ((month == 7 && day >= 23) || (month == 8 && day <= 22))  return "Leo";
            if ((month == 8 && day >= 23) || (month == 9 && day <= 22))  return "Virgo";
            if ((month == 9 && day >= 23) || (month == 10 && day <= 22)) return "Libra";
            if ((month == 10 && day >= 23) || (month == 11 && day <= 21)) return "Scorpio";
            if ((month == 11 && day >= 22) || (month == 12 && day <= 21)) return "Sagittarius";
            return "Capricorn";
        } catch (DateTimeParseException e) {
            return "";
        }
    }

    private boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private CareerPositionsDto mapToCareerPositionsDto(CareerPositions positions) {
        CareerPositionsDto dto = new CareerPositionsDto();
        dto.setPositionId(positions.getPositionId());
        dto.setPositionName(positions.getPositionName());
        dto.setStatus(positions.getStatus());
        dto.setPositionType(positions.getPositionType());
        return dto;
    }

    private CountryDto mapToCountryDto(Country country) {
        CountryDto dto = new CountryDto();
        dto.setCountryId(country.getCountryId());
        dto.setName(country.getName());
        dto.setCode(country.getCode());
        dto.setFlag(country.getFlag());
        return dto;
    }

    private StateDto mapToStateDto(State state) {
        StateDto dto = new StateDto();
        dto.setStateId(state.getStateId());
        dto.setName(state.getName());
        return dto;
    }

    private LanguageDto mapToLanguageDto(Language language) {
        LanguageDto dto = new LanguageDto();
        dto.setLanguageId(language.getLanguageId());
        dto.setName(language.getName());
        return dto;
    }

    @Override
    public void deleteApplication(Long id) {
        CareerApplication application = careerApplicationRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Application not found with ID: " + id));

        deleteStoredFile(application.getPhotoPath());
        deleteStoredFile(application.getIqamaPhotoPath());
        deleteStoredFile(application.getCvPath());
        deleteStoredFile(application.getHumanVerImgPath());

        careerApplicationRepository.delete(application);
    }

    private void deleteStoredFile(String storedPath) {
        if (isBlank(storedPath)) return;
        try {
            Path uploadRoot = Paths.get(UPLOAD_DIR).toAbsolutePath().normalize();
            Path stored = Paths.get(storedPath.replace("\\", "/"));
            Path target = stored.isAbsolute()
                    ? stored.toAbsolutePath().normalize()
                    : Paths.get("").toAbsolutePath().resolve(stored).normalize();

            if (!target.startsWith(uploadRoot)) {
                System.out.println("Skipped deleting file outside career uploads: " + storedPath);
                return;
            }

            Files.deleteIfExists(target);
        } catch (IOException e) {
            throw new RuntimeException("Failed to delete application file: " + storedPath, e);
        }
    }
}
