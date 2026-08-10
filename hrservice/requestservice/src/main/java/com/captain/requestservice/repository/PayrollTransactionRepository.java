package com.captain.requestservice.repository;

import com.captain.requestservice.entity.PayrollTransaction;
import com.captain.requestservice.enums.PayrollTransactionType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Repository
public interface PayrollTransactionRepository extends JpaRepository<PayrollTransaction, Long> {
    List<PayrollTransaction> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<PayrollTransaction> findByTransactionDateBetweenOrderByCreatedAtDesc(LocalDate from, LocalDate to);

    @Query("select coalesce(sum(t.amount), 0) from PayrollTransaction t where t.transactionType = :type and t.transactionDate between :from and :to")
    BigDecimal sumByTypeBetween(@Param("type") PayrollTransactionType type, @Param("from") LocalDate from, @Param("to") LocalDate to);

    boolean existsByUserIdAndTransactionDateAndTransactionType(Long userId, LocalDate date, PayrollTransactionType transactionType);
}
