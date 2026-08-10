package com.captain.requestservice.dto;

import com.captain.requestservice.enums.PayrollPermissionCode;
import com.captain.requestservice.enums.PayrollTransactionType;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

public class PayrollDtos {
        public record SalaryConfigurationRequest(
                        Long userId,
                        BigDecimal monthlySalary,
                        LocalDate effectiveDate,
                        LocalTime entryTime,
                        LocalTime exitTime,
                        Double workingHours) {
        }

        public record SalaryConfigurationResponse(
                        Long id,
                        Long userId,
                        String employeeName,
                        BigDecimal monthlySalary,
                        BigDecimal dailySalary,
                        LocalDate effectiveDate,
                        boolean active,
                        LocalTime entryTime,
                        LocalTime exitTime,
                        Double workingHours) {
        }

        public record PayrollTransactionRequest(
                        Long userId,
                        PayrollTransactionType transactionType,
                        BigDecimal amount,
                        String reason,
                        String remarks,
                        LocalDate transactionDate) {
        }

        public record DailySalaryEntryRequest(
                        Long userId,
                        LocalDate date,
                        BigDecimal bonus,
                        String bonusReason,
                        BigDecimal commission,
                        String commissionReason,
                        BigDecimal deduction,
                        String deductionReason,
                        String remarks) {
        }

        public record SalaryPaymentRequest(
                        Long userId,
                        BigDecimal amount,
                        String paymentMethod,
                        String referenceNumber,
                        String remarks) {
        }

        public record PayrollTransactionResponse(
                        Long id,
                        Long userId,
                        String employeeName,
                        PayrollTransactionType transactionType,
                        BigDecimal amount,
                        String reason,
                        String remarks,
                        String paymentMethod,
                        String referenceNumber,
                        LocalDate transactionDate,
                        LocalDateTime createdAt) {
        }

        public record WalletResponse(
                        Long userId,
                        String employeeName,
                        BigDecimal pendingBalance,
                        BigDecimal paidBalance,
                        BigDecimal bonusTotal,
                        BigDecimal commissionTotal,
                        BigDecimal deductionTotal,
                        LocalDateTime updatedAt,
                        LocalTime entryTime,
                        LocalTime exitTime,
                        Double workingHours) {
        }

        public record PermissionResponse(
                        Long id,
                        PayrollPermissionCode code,
                        String description) {
        }

        public record PermissionAssignmentRequest(
                        Long userId,
                        PayrollPermissionCode code) {
        }

        public record UserPermissionResponse(
                        Long userId,
                        String employeeName,
                        String email,
                        List<PayrollPermissionCode> permissions) {
        }

        public record PayrollReportResponse(
                        LocalDate from,
                        LocalDate to,
                        BigDecimal dailySalaryTotal,
                        BigDecimal bonusTotal,
                        BigDecimal commissionTotal,
                        BigDecimal deductionTotal,
                        BigDecimal salaryPaymentTotal,
                        BigDecimal netAccruedTotal) {
        }
}
