package com.captain.requestservice.entity;

import com.captain.requestservice.enums.PayrollPermissionCode;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "permissions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Permission {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, unique = true)
    private PayrollPermissionCode code;

    @Column(nullable = false)
    private String description;
}
