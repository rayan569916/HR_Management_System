package com.captain.requestservice.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "employee_wallet")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EmployeeWallet {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(name = "pending_balance", nullable = false, precision = 12, scale = 2)
    private BigDecimal pendingBalance;

    @Column(name = "paid_balance", nullable = false, precision = 12, scale = 2)
    private BigDecimal paidBalance;

    @Column(name = "bonus_total", nullable = false, precision = 12, scale = 2)
    private BigDecimal bonusTotal;

    @Column(name = "commission_total", nullable = false, precision = 12, scale = 2)
    private BigDecimal commissionTotal;

    @Column(name = "deduction_total", nullable = false, precision = 12, scale = 2)
    private BigDecimal deductionTotal;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        if (pendingBalance == null) pendingBalance = BigDecimal.ZERO;
        if (paidBalance == null) paidBalance = BigDecimal.ZERO;
        if (bonusTotal == null) bonusTotal = BigDecimal.ZERO;
        if (commissionTotal == null) commissionTotal = BigDecimal.ZERO;
        if (deductionTotal == null) deductionTotal = BigDecimal.ZERO;
        updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
