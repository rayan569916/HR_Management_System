package com.captain.requestservice.service.careers;

import com.captain.requestservice.dto.careers.CareersDto.*;
import com.captain.requestservice.dto.careers.CareerFolderDto;
import com.captain.requestservice.entity.careers.CareerApplication;
import com.captain.requestservice.entity.careers.CareerFolder;
import com.captain.requestservice.entity.careers.CareerPositions;
import com.captain.requestservice.entity.careers.Country;
import com.captain.requestservice.entity.careers.Language;
import com.captain.requestservice.entity.careers.State;
import com.captain.requestservice.entity.careers.UserCareerFolderAccess;
import com.captain.requestservice.enums.PayrollPermissionCode;
import com.captain.requestservice.repository.careers.CareerApplicationRepository;
import com.captain.requestservice.repository.careers.CareerFolderRepository;
import com.captain.requestservice.repository.careers.CareerPositionsRepository;
import com.captain.requestservice.repository.careers.CountryRepository;
import com.captain.requestservice.repository.careers.LanguageRepository;
import com.captain.requestservice.repository.careers.StateRepository;
import com.captain.requestservice.repository.careers.UserCareerFolderAccessRepository;

import jakarta.transaction.Transactional;

import com.captain.requestservice.repository.UserPermissionRepository;
import com.captain.requestservice.repository.UserRepository;
import com.captain.requestservice.entity.User;


import java.util.Set;
import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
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
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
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
    private final CareerFolderRepository careerFolderRepository;
    private final UserRepository userRepository;
    private final UserCareerFolderAccessRepository folderAccessRepository;
    private final UserPermissionRepository userPermissionRepository;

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
    public CareerManagementDashboard getManagementDashboard(List<String> language,
            List<String> country,
            List<String> state,
            List<String> position,
            List<String> zodiacSign,
            List<String> gender,
            List<String> carAvailable,
            List<String> folderId,
            String search,
            String sortBy,
            String sortDir,
            int page,
            int size,
            Long callerUserId) {
        // ── Tier 1: Full access ──────────────────────────────────────────────────
        // Users with CAREER_FOLDER_MANAGEMENT see every applicant, including
        // unassigned ones.  We never touch UserCareerFolderAccess for them.
        boolean hasFolderManagementPerm = userPermissionRepository
                .existsByUserIdAndPermissionCode(callerUserId, PayrollPermissionCode.CAREER_FOLDER_MANAGEMENT);

        if (hasFolderManagementPerm) {
            // folderId passes through unchanged:
            //   null/empty  → no folder filter → all applicants (incl. unassigned)
            //   specific ID → only those folders
        } else {
            // ── Tier 2: Folder-scoped access ─────────────────────────────────────
            // User has no CAREER_FOLDER_MANAGEMENT permission.
            // Check whether they have any explicit folder assignments.
            List<Long> assignedFolderIds = folderAccessRepository.findByUserId(callerUserId)
                    .stream()
                    .map(UserCareerFolderAccess::getFolderId)
                    .collect(Collectors.toList());

            if (assignedFolderIds.isEmpty()) {
                // ── Tier 3: No access ────────────────────────────────────────────
                CareerManagementDashboard empty = new CareerManagementDashboard();
                empty.setTotalRequests(0L);
                empty.setFilteredRequests(0L);
                empty.setTotalElements(0L);
                empty.setTotalPages(0);
                empty.setApplications(Collections.emptyList());
                return empty;
            }

            // Scope: intersect caller's explicit folder filter (if any) with their
            // allowed set.  If the caller sent no filter, default to their full list.
            if (folderId == null || folderId.isEmpty()) {
                folderId = assignedFolderIds.stream()
                        .map(String::valueOf)
                        .collect(Collectors.toList());
            } else {
                Set<String> allowedStr = assignedFolderIds.stream()
                        .map(String::valueOf)
                        .collect(Collectors.toSet());
                folderId = folderId.stream()
                        .filter(allowedStr::contains)
                        .collect(Collectors.toList());
                if (folderId.isEmpty()) {
                    CareerManagementDashboard empty = new CareerManagementDashboard();
                    empty.setTotalRequests(0L);
                    empty.setFilteredRequests(0L);
                    empty.setTotalElements(0L);
                    empty.setTotalPages(0);
                    empty.setApplications(Collections.emptyList());
                    return empty;
                }
            }
        }

        Specification<CareerApplication> spec = buildApplicationFilter(language, country, state, position, gender,
                carAvailable, folderId, search);


        // Zodiac sign is a computed field (not a DB column), so if it is requested
        // we cannot filter it at the DB level. We fall back to fetching all matched
        // records in-memory for that specific filter, then paginate ourselves.
        if (zodiacSign != null) {
            List<String> validZodiacs = normalizeFilterValues(zodiacSign);
            if (!validZodiacs.isEmpty()) {
                List<String> lowerZodiac = validZodiacs.stream()
                        .map(String::toLowerCase)
                        .collect(Collectors.toList());
                List<CareerApplication> matchedApplications = careerApplicationRepository.findAll(spec,
                        Sort.by(Sort.Direction.DESC, "submittedAt"));
                Map<Long, CareerFolder> foldersById = loadFoldersForApplications(matchedApplications);
                Map<Long, User> usersById = loadUsersForRemarks(matchedApplications);
                List<CareerApplicationManagementDto> all = matchedApplications.stream()
                        .map(app -> mapToManagementDto(app, foldersById, usersById))
                        .filter(dto -> dto.getZodiacSign() != null
                                && lowerZodiac.contains(dto.getZodiacSign().toLowerCase()))
                        .collect(Collectors.toList());

                if (sortBy != null && !sortBy.trim().isEmpty()) {
                    boolean isDesc = "desc".equalsIgnoreCase(sortDir);
                    all.sort((a, b) -> {
                        int cmp = 0;
                        if ("id".equalsIgnoreCase(sortBy)) {
                            cmp = Long.compare(a.getId() != null ? a.getId() : 0, b.getId() != null ? b.getId() : 0);
                        } else if ("salaryExpectation".equalsIgnoreCase(sortBy)) {
                            cmp = Double.compare(a.getSalaryExpectation() != null ? a.getSalaryExpectation() : 0,
                                    b.getSalaryExpectation() != null ? b.getSalaryExpectation() : 0);
                        } else {
                            // Default fallback
                            cmp = 0;
                        }
                        return isDesc ? -cmp : cmp;
                    });
                }

                int total = all.size();
                int fromIndex = page * size;
                int toIndex = Math.min(fromIndex + size, total);
                List<CareerApplicationManagementDto> pageSlice = fromIndex >= total ? Collections.emptyList()
                        : all.subList(fromIndex, toIndex);

                int totalPages = size == 0 ? 0 : (int) Math.ceil((double) total / size);

                CareerManagementDashboard dashboard = new CareerManagementDashboard();
                dashboard.setTotalRequests(careerApplicationRepository.count());
                dashboard.setFilteredRequests(total);
                dashboard.setTotalElements(total);
                dashboard.setTotalPages(totalPages);
                dashboard.setApplications(pageSlice);
                return dashboard;
            }
        }

        // Standard path: let the DB handle pagination and sorting.
        Sort sort = Sort.by(Sort.Direction.DESC, "submittedAt");
        if (sortBy != null && !sortBy.trim().isEmpty()) {
            Sort.Direction direction = "desc".equalsIgnoreCase(sortDir) ? Sort.Direction.DESC : Sort.Direction.ASC;
            String dbSortCol = "submittedAt";
            if ("id".equalsIgnoreCase(sortBy)) {
                dbSortCol = "id";
            } else if ("salaryExpectation".equalsIgnoreCase(sortBy)) {
                dbSortCol = "salaryExpectation";
            }
            sort = Sort.by(direction, dbSortCol);
        }

        PageRequest pageRequest = PageRequest.of(page, size, sort);
        Page<CareerApplication> resultPage = careerApplicationRepository.findAll(spec, pageRequest);

        List<CareerApplication> pageContent = resultPage.getContent();
        Map<Long, CareerFolder> foldersById = loadFoldersForApplications(pageContent);
        Map<Long, User> usersById = loadUsersForRemarks(pageContent);
        List<CareerApplicationManagementDto> applications = pageContent.stream()
                .map(app -> mapToManagementDto(app, foldersById, usersById))
                .collect(Collectors.toList());

        CareerManagementDashboard dashboard = new CareerManagementDashboard();
        dashboard.setTotalRequests(careerApplicationRepository.count());
        dashboard.setFilteredRequests(resultPage.getTotalElements());
        dashboard.setTotalElements(resultPage.getTotalElements());
        dashboard.setTotalPages(resultPage.getTotalPages());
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
        String photoPath = saveFile(photo, "photo_");
        String iqamaPath = saveFile(iqamaPhoto, "iqama_");
        String cvPath = saveFile(cv, "cv_");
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
                        ? String.join(",", request.getPositionsInterestedIn())
                        : null)
                .languagesKnown(request.getLanguagesKnown() != null
                        ? String.join(",", request.getLanguagesKnown())
                        : null)
                .photoPath(photoPath)
                .iqamaPhotoPath(iqamaPath)
                .cvPath(cvPath)
                .humanVerImgPath(humanVerImgPath)
                .folderId(getOrCreateUnassignedFolder().getId())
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
        if (file == null || file.isEmpty())
            return null;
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
            List<String> language, List<String> country, List<String> state, List<String> position,
            List<String> gender, List<String> carAvailable, List<String> folderId, String search) {
        return (root, query, cb) -> {
            var predicates = new java.util.ArrayList<jakarta.persistence.criteria.Predicate>();

            if (country != null) {
                var valid = normalizeFilterValues(country);
                if (!valid.isEmpty()) {
                    var ors = valid.stream()
                            .map(c -> cb.like(cb.lower(root.get("country")), "%" + c.toLowerCase() + "%"))
                            .toArray(jakarta.persistence.criteria.Predicate[]::new);
                    predicates.add(cb.or(ors));
                }
            }
            if (state != null) {
                var valid = normalizeFilterValues(state);
                if (!valid.isEmpty()) {
                    var ors = valid.stream()
                            .map(s -> cb.like(cb.lower(root.get("state")), "%" + s.toLowerCase() + "%"))
                            .toArray(jakarta.persistence.criteria.Predicate[]::new);
                    predicates.add(cb.or(ors));
                }
            }
            if (language != null) {
                var valid = normalizeFilterValues(language);
                if (!valid.isEmpty()) {
                    var ors = valid.stream()
                            .map(l -> cb.like(cb.lower(root.get("languagesKnown")), "%" + l.toLowerCase() + "%"))
                            .toArray(jakarta.persistence.criteria.Predicate[]::new);
                    predicates.add(cb.or(ors));
                }
            }
            if (position != null) {
                var valid = normalizeFilterValues(position);
                if (!valid.isEmpty()) {
                    var ors = valid.stream()
                            .map(p -> cb.like(cb.lower(root.get("positionsInterestedIn")), "%" + p.toLowerCase() + "%"))
                            .toArray(jakarta.persistence.criteria.Predicate[]::new);
                    predicates.add(cb.or(ors));
                }
            }
            if (gender != null) {
                var valid = normalizeFilterValues(gender);
                if (!valid.isEmpty()) {
                    var ors = valid.stream()
                            .map(g -> cb.equal(cb.lower(root.get("gender")), g.toLowerCase()))
                            .toArray(jakarta.persistence.criteria.Predicate[]::new);
                    predicates.add(cb.or(ors));
                }
            }
            if (carAvailable != null) {
                var valid = normalizeFilterValues(carAvailable);
                if (!valid.isEmpty()) {
                    var ors = valid.stream()
                            .map(c -> cb.equal(cb.lower(root.get("carAvailable")), c.toLowerCase()))
                            .toArray(jakarta.persistence.criteria.Predicate[]::new);
                    predicates.add(cb.or(ors));
                }
            }
            if (folderId != null) {
                List<String> normFolders = normalizeFilterValues(folderId);
                boolean includeUnassigned = normFolders.contains("-1");
                List<Long> ids = normFolders.stream()
                        .filter(f -> !"-1".equals(f))
                        .map(f -> {
                            try {
                                return Long.valueOf(f);
                            } catch (Exception e) {
                                return null;
                            }
                        })
                        .filter(java.util.Objects::nonNull)
                        .collect(Collectors.toList());

                if (includeUnassigned && !ids.isEmpty()) {
                    predicates.add(cb.or(
                            root.get("folderId").isNull(),
                            root.get("folderId").in(ids)));
                } else if (includeUnassigned) {
                    predicates.add(root.get("folderId").isNull());
                } else if (!ids.isEmpty()) {
                    predicates.add(root.get("folderId").in(ids));
                }
            }
            if (!isBlank(search)) {
                String pattern = "%" + search.toLowerCase() + "%";
                var searchOr = cb.or(
                        cb.like(cb.lower(root.get("fullName")), pattern),
                        cb.like(cb.lower(root.get("email")), pattern),
                        cb.like(cb.lower(root.get("phone1")), pattern));
                predicates.add(searchOr);
            }

            if (predicates.isEmpty()) {
                return cb.conjunction();
            }
            return cb.and(predicates.toArray(new jakarta.persistence.criteria.Predicate[0]));
        };
    }

    private List<String> normalizeFilterValues(List<String> values) {
        if (values == null)
            return Collections.emptyList();
        return values.stream()
                .filter(s -> s != null && !s.trim().isEmpty())
                .flatMap(s -> Arrays.stream(s.split(",")))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .distinct()
                .collect(Collectors.toList());
    }

    private Map<Long, CareerFolder> loadFoldersForApplications(List<CareerApplication> applications) {
        List<Long> folderIds = applications.stream()
                .map(CareerApplication::getFolderId)
                .filter(Objects::nonNull)
                .distinct()
                .collect(Collectors.toList());

        if (folderIds.isEmpty()) {
            return Collections.emptyMap();
        }

        return careerFolderRepository.findAllById(folderIds).stream()
                .collect(Collectors.toMap(CareerFolder::getId, folder -> folder));
    }

    private Map<Long, User> loadUsersForRemarks(List<CareerApplication> applications) {
        List<Long> userIds = applications.stream()
                .map(CareerApplication::getRemarks)
                .filter(Objects::nonNull)
                .flatMap(List::stream)
                .map(CareerApplication.CareerRemark::getUserId)
                .filter(Objects::nonNull)
                .distinct()
                .collect(Collectors.toList());

        if (userIds.isEmpty()) {
            return Collections.emptyMap();
        }

        return userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, user -> user));
    }

    private CareerApplicationManagementDto mapToManagementDto(CareerApplication app,
            Map<Long, CareerFolder> foldersById, Map<Long, User> usersById) {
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
        if (app.getFolderId() != null) {
            CareerFolder folder = foldersById.get(app.getFolderId());
            FolderDto folderDto = new FolderDto();
            folderDto.setFolderId(app.getFolderId());
            folderDto.setFolderName(folder != null ? folder.getName() : null);
            dto.setFolder(folderDto);
        }
        dto.setRemarks(mapRemarks(app.getRemarks(), usersById));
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

    private List<CareerRemarkDto> mapRemarks(List<CareerApplication.CareerRemark> remarks, Map<Long, User> usersById) {
        if (remarks == null)
            return Collections.emptyList();
        return remarks.stream()
                .filter(Objects::nonNull)
                .map(remark -> {
                    CareerRemarkDto dto = new CareerRemarkDto();
                    dto.setId(remark.getId());
                    dto.setUserId(remark.getUserId());
                    dto.setRemarks(remark.getRemarks());
                    User user = usersById.get(remark.getUserId());
                    dto.setUserFullName(user != null ? user.getName() : "Unknown User");
                    return dto;
                })
                .collect(Collectors.toList());
    }

    private String toPublicCareerImagePath(String storedPath) {
        if (isBlank(storedPath))
            return null;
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
        if (isBlank(dateStr))
            return "";
        try {
            LocalDate date = LocalDate.parse(dateStr);
            int month = date.getMonthValue();
            int day = date.getDayOfMonth();
            if ((month == 1 && day >= 20) || (month == 2 && day <= 18))
                return "Aquarius";
            if ((month == 2 && day >= 19) || (month == 3 && day <= 20))
                return "Pisces";
            if ((month == 3 && day >= 21) || (month == 4 && day <= 19))
                return "Aries";
            if ((month == 4 && day >= 20) || (month == 5 && day <= 20))
                return "Taurus";
            if ((month == 5 && day >= 21) || (month == 6 && day <= 20))
                return "Gemini";
            if ((month == 6 && day >= 21) || (month == 7 && day <= 22))
                return "Cancer";
            if ((month == 7 && day >= 23) || (month == 8 && day <= 22))
                return "Leo";
            if ((month == 8 && day >= 23) || (month == 9 && day <= 22))
                return "Virgo";
            if ((month == 9 && day >= 23) || (month == 10 && day <= 22))
                return "Libra";
            if ((month == 10 && day >= 23) || (month == 11 && day <= 21))
                return "Scorpio";
            if ((month == 11 && day >= 22) || (month == 12 && day <= 21))
                return "Sagittarius";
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
        if (isBlank(storedPath))
            return;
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

    // ─── Folder Management ───────────────────────────────────────────────────────

    @Override
    public CareerApplicationManagementDto addApplicationRemark(Long applicationId, Long userId,
            AddCareerRemarkRequest request) {
        if (request == null || isBlank(request.getRemarks())) {
            throw new RuntimeException("Remarks cannot be empty");
        }

        CareerApplication application = careerApplicationRepository.findById(applicationId)
                .orElseThrow(() -> new RuntimeException("Application not found: " + applicationId));

        List<CareerApplication.CareerRemark> remarks = application.getRemarks() == null
                ? new ArrayList<>()
                : new ArrayList<>(application.getRemarks());

        remarks.add(new CareerApplication.CareerRemark(
                UUID.randomUUID().toString(),
                userId,
                request.getRemarks().trim()));

        application.setRemarks(remarks);
        CareerApplication saved = careerApplicationRepository.save(application);
        Map<Long, CareerFolder> foldersById = loadFoldersForApplications(List.of(saved));
        Map<Long, User> usersById = loadUsersForRemarks(List.of(saved));
        return mapToManagementDto(saved, foldersById, usersById);
    }

    @Override
    public List<CareerFolderDto> getAllFolders() {
        return careerFolderRepository.findAll(Sort.by(Sort.Direction.ASC, "priorityOrder")).stream()
                .map(this::mapToFolderDto)
                .collect(Collectors.toList());
    }

    @Override
    public CareerFolderDto createFolder(CareerFolderDto request) {
        CareerFolder folder = CareerFolder.builder()
                .name(request.getName())
                .minimumCount(request.getMinimumCount())
                .priorityOrder(request.getPriorityOrder())
                .isBin(false)
                .build();
        return mapToFolderDto(careerFolderRepository.save(folder));
    }

    @Override
    public CareerFolderDto updateFolder(Long id, CareerFolderDto request) {
        CareerFolder folder = careerFolderRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Folder not found: " + id));
        if (Boolean.TRUE.equals(folder.getIsBin())) {
            throw new RuntimeException("Cannot modify the Bin folder");
        }
        if (Boolean.TRUE.equals(folder.getIsUnassigned())) {
            throw new RuntimeException("Cannot modify the Unassigned folder");
        }
        folder.setName(request.getName());
        folder.setMinimumCount(request.getMinimumCount());
        folder.setPriorityOrder(request.getPriorityOrder());
        return mapToFolderDto(careerFolderRepository.save(folder));
    }

    @Override
    public void assignToFolder(Long applicationId, Long folderId) {
        CareerApplication app = careerApplicationRepository.findById(applicationId)
                .orElseThrow(() -> new RuntimeException("Application not found: " + applicationId));
        careerFolderRepository.findById(folderId)
                .orElseThrow(() -> new RuntimeException("Folder not found: " + folderId));
        app.setFolderId(folderId);
        careerApplicationRepository.save(app);
    }

    @Override
    public void moveToBin(Long applicationId) {
        CareerApplication app = careerApplicationRepository.findById(applicationId)
                .orElseThrow(() -> new RuntimeException("Application not found: " + applicationId));
        CareerFolder bin = careerFolderRepository.findByIsBinTrue()
                .orElseGet(() -> careerFolderRepository.save(
                        CareerFolder.builder().name("Bin").priorityOrder(999).isBin(true).build()));
        app.setFolderId(bin.getId());
        careerApplicationRepository.save(app);
    }

    private CareerFolderDto mapToFolderDto(CareerFolder folder) {
        long count = careerApplicationRepository.countByFolderId(folder.getId());
        return CareerFolderDto.builder()
                .id(folder.getId())
                .name(folder.getName())
                .minimumCount(folder.getMinimumCount())
                .priorityOrder(folder.getPriorityOrder())
                .isBin(folder.getIsBin())
                .isUnassigned(folder.getIsUnassigned())
                .applicantCount(count)
                .build();
    }

    // ─── Unassigned Folder Helper ────────────────────────────────────────────────

    private CareerFolder getOrCreateUnassignedFolder() {
        return careerFolderRepository.findByIsUnassignedTrue()
                .orElseGet(() -> careerFolderRepository.save(
                        CareerFolder.builder()
                                .name("Unassigned")
                                .priorityOrder(0)
                                .isBin(false)
                                .isUnassigned(true)
                                .build()));
    }

    @Override
    @Transactional
    public void deleteFolder(Long folderId) {
        CareerFolder folder = careerFolderRepository.findById(folderId)
                .orElseThrow(() -> new RuntimeException("Folder not found: " + folderId));

        if (Boolean.TRUE.equals(folder.getIsBin())) {
            throw new RuntimeException("Cannot delete the Bin folder");
        }
        if (Boolean.TRUE.equals(folder.getIsUnassigned())) {
            throw new RuntimeException("Cannot delete the Unassigned folder");
        }

        // Move all applicants in this folder → Unassigned
        CareerFolder unassigned = getOrCreateUnassignedFolder();
        List<CareerApplication> applicants = careerApplicationRepository.findByFolderId(folderId);
        applicants.forEach(app -> app.setFolderId(unassigned.getId()));
        if (!applicants.isEmpty()) {
            careerApplicationRepository.saveAll(applicants);
        }

        // Remove user folder-access rows for this folder
        folderAccessRepository.deleteByFolderId(folderId);

        // Delete the folder itself
        careerFolderRepository.delete(folder);
    }

    @Override
    public List<UserWithCareerAccessDto> getUsersWithCareerAccess() {
        // Uses a scalar-projection query (u.id, u.name) so Hibernate never loads
        // the User entity proxy — avoiding the @Lob profilePicture auto-commit error.
        return userPermissionRepository
                .findUserIdAndNameByPermissionCode(PayrollPermissionCode.CAREER_MANAGEMENT)
                .stream()
                .map(row -> {
                    UserWithCareerAccessDto dto = new UserWithCareerAccessDto();
                    dto.setId((Long) row[0]);
                    dto.setName((String) row[1]);
                    return dto;
                })
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public void assignFolderToUsers(Long folderId, List<Long> userIds) {
        // Validate folder exists
        careerFolderRepository.findById(folderId)
                .orElseThrow(() -> new RuntimeException("Folder not found: " + folderId));

        // Collect user IDs already assigned to this folder
        Set<Long> alreadyAssigned = folderAccessRepository.findByFolderId(folderId)
                .stream()
                .map(UserCareerFolderAccess::getUserId)
                .collect(Collectors.toSet());

        Set<Long> incomingIds = new java.util.HashSet<>(userIds);

        // Remove users that are no longer in the incoming list
        for (Long uid : alreadyAssigned) {
            if (!incomingIds.contains(uid)) {
                folderAccessRepository.deleteByUserIdAndFolderId(uid, folderId);
            }
        }

        // Build insert list — only users who do NOT yet have an entry
        List<UserCareerFolderAccess> newAccess = userIds.stream()
                .filter(uid -> !alreadyAssigned.contains(uid))
                .map(uid -> UserCareerFolderAccess.builder()
                        .userId(uid)
                        .folderId(folderId)
                        .build())
                .collect(Collectors.toList());

        if (!newAccess.isEmpty()) {
            folderAccessRepository.saveAll(newAccess);
        }
    }

    @Override
    public FolderUsersResponse getFolderUsers(Long folderId) {
        CareerFolder folder = careerFolderRepository.findById(folderId)
                .orElseThrow(() -> new RuntimeException("Folder not found: " + folderId));

        List<UserWithCareerAccessDto> users = folderAccessRepository.findByFolderId(folderId)
                .stream()
                .map(ufa -> {
                    User u = userRepository.findById(ufa.getUserId()).orElse(null);
                    if (u == null)
                        return null;
                    UserWithCareerAccessDto dto = new UserWithCareerAccessDto();
                    dto.setId(u.getId());
                    dto.setName(u.getName());
                    return dto;
                })
                .filter(Objects::nonNull)
                .collect(Collectors.toList());

        FolderUsersResponse res = new FolderUsersResponse();
        res.setFolderId(folderId);
        res.setFolderName(folder.getName());
        res.setAssignedUsers(users);
        return res;
    }

    @Override
    public List<CareerFolderDto> getFoldersForUser(Long userId) {
        List<Long> folderIds = folderAccessRepository.findByUserId(userId)
                .stream().map(UserCareerFolderAccess::getFolderId).collect(Collectors.toList());
        if (folderIds.isEmpty())
            return Collections.emptyList();
        return careerFolderRepository.findAllById(folderIds).stream()
                .map(this::mapToFolderDto).collect(Collectors.toList());
    }

}
