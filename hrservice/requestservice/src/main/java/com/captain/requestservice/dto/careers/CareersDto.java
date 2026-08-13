package com.captain.requestservice.dto.careers;

import lombok.Data;

import java.util.List;

public class CareersDto {
    @Data
    public static class CountryDto {
        private Long countryId;
        private String name;
        private String code;
        private String flag;
    }

    @Data
    public static class StateDto {
        private Long stateId;
        private String name;
    }

    @Data
    public static class LanguageDto {
        private Long languageId;
        private String name;
    }

    @Data
    public static class CareerPositionsDto {
        private Long positionId;
        private String positionName;
        private String status;
        private String positionType;
    }

    @Data
    public static class CareerApplicationRequest {
        private String fullName;
        private String email;
        private String phone1;
        private String phone2;
        private String whatsapp;
        private String currentLocation;
        private String country;
        private String state;
        private String realDob;
        private String legalDob;
        private Double salaryExpectation;
        private Double lastSalarySar;
        private Double yearsExperienceSaudi;
        private String carAvailable;
        private String carType;
        private List<String> positionsInterestedIn;
        private List<String> languagesKnown;
        private String gender;
    }

    @Data
    public static class CareerApplicationResponse {
        private Long id;
        private String status;
        private String message;
    }

    @Data
    public static class CareerManagementDashboard {
        private long totalRequests;
        private long filteredRequests;
        private long totalPages;
        private long totalElements;
        private List<CareerApplicationManagementDto> applications;
    }

    @Data
    public static class CareerApplicationManagementDto {
        private Long id;
        private String fullName;
        private String email;
        private String phone1;
        private String country;
        private String state;
        private String realDob;
        private String legalDob;
        private String zodiacSign;
        private Double salaryExpectation;
        private Double lastSalarySar;
        private Double yearsExperienceSaudi;
        private String carAvailable;
        private String carType;
        private List<String> positionsInterestedIn;
        private List<String> languagesKnown;
        private String photoPath;
        private String iqamaPhotoPath;
        private String humanVerImgPath;
        private String cvPath;
        private String status;
        private String submittedAt;
        private FolderDto folder;
        private List<CareerRemarkDto> remarks;
    }

    @Data
    public static class FolderDto {
        private String folderName;
        private Long folderId;
    }

    @Data
    public static class CareerRemarkDto {
        private String id;
        private Long userId;
        private String userFullName;
        private String remarks;
    }

    @Data
    public static class AddCareerRemarkRequest {
        private String remarks;
    }

    @Data
    public static class CountryCreateRequest {
        private String name;
        private String code;
        private String flag;
    }

    @Data
    public static class StateCreateRequest {
        private String name;
        private Long countryId;
    }

    @Data
    public static class LanguageCreateRequest {
        private String name;
    }

    @Data
    public static class PositionCreateRequest {
        private String positionName;
        private String status;
        private String positionType;
    }

    @Data
    public static class UserWithCareerAccessDto {
        private Long id;
        private String name;
    }

    @Data
    public static class FolderAssignmentRequest {
        private Long folderId;
        private List<Long> userIds; // replaces existing assignment (full replace)
    }

    @Data
    public static class FolderUsersResponse {
        private Long folderId;
        private String folderName;
        private List<UserWithCareerAccessDto> assignedUsers;
    }
}
