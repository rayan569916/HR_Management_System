package com.captain.requestservice.entity.agreement;

import com.captain.requestservice.entity.User;
import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

/**
 * Grants a specific user the right to create agreements under a given category.
 */
@Entity
@Table(
    name = "user_category_access",
    uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "category_id"})
)
@Data
public class UserCategoryAccess {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private AgreementCategory category;

    @Column(name = "granted_by", nullable = false)
    private Long grantedBy;

    @Column(name = "granted_at", nullable = false)
    private LocalDateTime grantedAt = LocalDateTime.now();

    @PrePersist
    public void prePersist() {
        if (grantedAt == null) {
            grantedAt = LocalDateTime.now();
        }
    }
}
