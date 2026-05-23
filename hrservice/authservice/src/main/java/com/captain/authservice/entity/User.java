package com.captain.authservice.entity;

import jakarta.persistence.*;
import lombok.Data;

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
    @Column(name = "profile_picture", length = 100000)
    private byte[] profilePicture;

    private boolean is2faEnabled = false;
    private String secret;

    private String provider;

    @Column(name = "position_description")
    private String positionDescription;
}