package com.captain.authservice.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Data
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String email;
    private String fullName;
    private String name;
    private String password;
    private String role;
    @Column(name = "department_id")
    private Long departmentId;

    @Lob
    @Basic(fetch = FetchType.LAZY)
    @Column(name = "profile_picture", length = 100000)
    private byte[] profilePicture;

    private boolean is2faEnabled = false;
    private String secret;

    private String provider;

    @Column(name = "position_description")
    private String positionDescription;

        @Column(name = "primary_number")
    private String primaryNumber;
    
    @Column(name = "secondary_number")
    private String secondaryNumber;

    @Column(name = "qr_code_data", length = 1000)
    private String qrCodeData;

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
