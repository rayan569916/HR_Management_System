package com.captain.requestservice.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "system_banners")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SystemBanner {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String message;

    @JsonProperty("isActive")
    @Column(nullable = false)
    private boolean isActive;

    /**
     * ALL  → shown to every authenticated user
     * INDIVIDUAL → shown only to users whose IDs are in targetUserIds
     */
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private TargetAudience targetAudience = TargetAudience.ALL;

    /**
     * Populated only when targetAudience = INDIVIDUAL.
     * Stored in a separate join table: system_banner_target_users.
     */
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(
        name = "system_banner_target_users",
        joinColumns = @JoinColumn(name = "banner_id")
    )
    @Column(name = "user_id")
    @Builder.Default
    private List<Long> targetUserIds = new ArrayList<>();

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public enum TargetAudience {
        ALL, INDIVIDUAL
    }
}
