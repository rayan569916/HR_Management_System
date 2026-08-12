package com.captain.requestservice.service.careers;

import com.captain.requestservice.dto.careers.CareersDto.*;
import com.captain.requestservice.dto.careers.CareerFolderDto;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface CareerService {
    List<CareerPositionsDto> getAllPositions();
    List<CountryDto> getAllCountries();
    List<StateDto> getAllStates(Long countryId);
    List<LanguageDto> getAllLanguages();
    CareerManagementDashboard getManagementDashboard(List<String> language,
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
                                                     int size);
    List<CareerFolderDto> getAllFolders();
    CareerFolderDto createFolder(CareerFolderDto request);
    CareerFolderDto updateFolder(Long id, CareerFolderDto request);
    void assignToFolder(Long applicationId, Long folderId);
    void moveToBin(Long applicationId);
    CareerApplicationManagementDto addApplicationRemark(Long applicationId, Long userId, AddCareerRemarkRequest request);
    CountryDto createCountry(CountryCreateRequest request);
    StateDto createState(StateCreateRequest request);
    LanguageDto createLanguage(LanguageCreateRequest request);
    CareerPositionsDto createPosition(PositionCreateRequest request);
    CountryDto updateCountry(Long id, CountryCreateRequest request);
    StateDto updateState(Long id, StateCreateRequest request);
    LanguageDto updateLanguage(Long id, LanguageCreateRequest request);
    CareerPositionsDto updatePosition(Long id, PositionCreateRequest request);
    CareerApplicationResponse submitApplication(CareerApplicationRequest request,
                                                MultipartFile photo,
                                                MultipartFile iqamaPhoto,
                                                MultipartFile cv,
                                                MultipartFile humanVerImg);
    void deleteApplication(Long id);
}
