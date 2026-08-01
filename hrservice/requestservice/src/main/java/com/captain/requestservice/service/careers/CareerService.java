package com.captain.requestservice.service.careers;

import com.captain.requestservice.dto.careers.CareersDto.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface CareerService {
    List<CareerPositionsDto> getAllPositions();
    List<CountryDto> getAllCountries();
    List<StateDto> getAllStates(Long countryId);
    List<LanguageDto> getAllLanguages();
    CareerManagementDashboard getManagementDashboard(String language,
                                                     String country,
                                                     String state,
                                                     String position,
                                                     String zodiacSign);
    CountryDto createCountry(CountryCreateRequest request);
    StateDto createState(StateCreateRequest request);
    LanguageDto createLanguage(LanguageCreateRequest request);
    CareerPositionsDto createPosition(PositionCreateRequest request);
    CareerApplicationResponse submitApplication(CareerApplicationRequest request,
                                                MultipartFile photo,
                                                MultipartFile iqamaPhoto,
                                                MultipartFile cv,
                                                MultipartFile humanVerImg);
    void deleteApplication(Long id);
}

