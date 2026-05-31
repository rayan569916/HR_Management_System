package com.captain.requestservice.entity;

import java.time.LocalDateTime;

import com.captain.requestservice.enums.Role;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties({ "hibernateLazyInitializer", "handler" })
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    private String fullName;

    @Column(nullable = false)
    private String name;

    private String password;
    private boolean is2faEnabled = false;
    private String secret;
    private String provider;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id")
    @com.fasterxml.jackson.annotation.JsonIgnoreProperties("employees")
    private Department department;

    @Column(name = "position_description")
    private String positionDescription;

    @Column(name = "primary_number")
    private String primaryNumber;

    @Column(name = "secondary_number")
    private String secondaryNumber;

    @Column(name = "qr_code_data", length = 1000)
    private String qrCodeData;

    @Lob
    @Basic(fetch = FetchType.LAZY)
    @Column(name = "profile_picture", length = 100000)
    private byte[] profilePicture;

    @Column(name = "deleted")
    private Boolean deleted = false;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    public boolean isDeleted() {
        return Boolean.TRUE.equals(deleted);
    }

    public void setDeleted(Boolean deleted) {
        this.deleted = Boolean.TRUE.equals(deleted);
    }

}
