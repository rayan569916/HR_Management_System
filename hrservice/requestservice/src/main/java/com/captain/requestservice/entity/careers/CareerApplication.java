package com.captain.requestservice.entity.careers;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.List;
import java.time.LocalDateTime;

@Entity
@Table(name = "career_applications")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CareerApplication {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String fullName;

    private String email;

    @Column(nullable = false)
    private String phone1;

    private String phone2;
    private String whatsapp;
    private String currentLocation;

    // Nationality (country name)
    private String country;
    // State / Province
    private String state;

    private String realDob;
    private String legalDob;

    // Career details
    private Double salaryExpectation;
    private Double lastSalarySar;
    private Double yearsExperienceSaudi;
    private String carAvailable;
    private String carType;
    private String gender;

    // Comma-separated lists stored as text
    @Column(length = 1000)
    private String positionsInterestedIn;

    @Column(length = 1000)
    private String languagesKnown;

    // File paths saved by the server
    private String photoPath;
    private String iqamaPhotoPath;
    private String cvPath;
    private String humanVerImgPath;

    @Column(nullable = false)
    private String status; // PENDING, REVIEWED, etc.

    private Long folderId;

    @Builder.Default
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private List<CareerRemark> remarks = new ArrayList<>();

    @Column(nullable = false)
    private LocalDateTime submittedAt;

    @PrePersist
    public void prePersist() {
        this.submittedAt = LocalDateTime.now();
        if (this.status == null) this.status = "PENDING";
        if (this.remarks == null) this.remarks = new ArrayList<>();
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CareerRemark implements Serializable {
        private String id;
        private Long userId;
        private String remarks;
    }
}
