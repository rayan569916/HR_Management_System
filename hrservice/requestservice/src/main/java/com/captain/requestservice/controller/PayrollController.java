package com.captain.requestservice.controller;

import com.captain.requestservice.dto.PayrollDtos.*;
import com.captain.requestservice.enums.PayrollPermissionCode;
import com.captain.requestservice.service.PayrollService;
import com.captain.requestservice.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/payroll")
@RequiredArgsConstructor
public class PayrollController {
    private final PayrollService payrollService;
    private final UserService userService;

    @GetMapping("/permissions")
    public List<PermissionResponse> getPermissions() {
        payrollService.requirePermission(getCurrentUserId(), PayrollPermissionCode.PAYROLL_MANAGER);
        return payrollService.getPermissions();
    }

    @GetMapping("/permissions/me")
    public UserPermissionResponse getMyPermissions() {
        System.out.println("permissions/me");
        return payrollService.getUserPermissions(getCurrentUserId());
    }

    @GetMapping("/permissions/assignments")
    public List<UserPermissionResponse> searchPermissionAssignments(@RequestParam(required = false) String search) {
        payrollService.requirePermission(getCurrentUserId(), PayrollPermissionCode.PAYROLL_MANAGER);
        return payrollService.searchUserPermissions(search);
    }

    @GetMapping("/permissions/users/{userId}")
    public UserPermissionResponse getUserPermissions(@PathVariable Long userId) {
        payrollService.requirePermission(getCurrentUserId(), PayrollPermissionCode.PAYROLL_MANAGER);
        return payrollService.getUserPermissions(userId);
    }

    @PostMapping("/permissions/assignments")
    public UserPermissionResponse assignPermission(@RequestBody PermissionAssignmentRequest request) {
        payrollService.requirePermission(getCurrentUserId(), PayrollPermissionCode.PAYROLL_MANAGER);
        return payrollService.assignPermission(request);
    }

    @DeleteMapping("/permissions/assignments/{userId}/{code}")
    public UserPermissionResponse removePermission(@PathVariable Long userId, @PathVariable PayrollPermissionCode code) {
        payrollService.requirePermission(getCurrentUserId(), PayrollPermissionCode.PAYROLL_MANAGER);
        return payrollService.removePermission(userId, code);
    }

    @GetMapping("/configurations")
    public List<SalaryConfigurationResponse> getSalaryConfigurations() {
        payrollService.requirePermission(getCurrentUserId(), PayrollPermissionCode.PAYROLL_MANAGER);
        return payrollService.getActiveSalaryConfigurations();
    }

    @PostMapping("/configurations")
    public SalaryConfigurationResponse configureSalary(@RequestBody SalaryConfigurationRequest request) {
        payrollService.requirePermission(getCurrentUserId(), PayrollPermissionCode.PAYROLL_MANAGER);
        return payrollService.configureSalary(request);
    }

    @GetMapping("/wallets/me")
    public WalletResponse getMyWallet() {
        Long userId = getCurrentUserId();
        requireViewOrManager(userId);
        return payrollService.getWallet(userId);
    }

    @GetMapping("/wallets/{userId}")
    public WalletResponse getWallet(@PathVariable Long userId) {
        payrollService.requirePermission(getCurrentUserId(), PayrollPermissionCode.PAYROLL_MANAGER);
        return payrollService.getWallet(userId);
    }

    @GetMapping("/wallets")
    public List<WalletResponse> getWallets() {
        payrollService.requirePermission(getCurrentUserId(), PayrollPermissionCode.PAYROLL_MANAGER);
        return payrollService.getWallets();
    }

    @GetMapping("/transactions/me")
    public List<PayrollTransactionResponse> getMyTransactions() {
        Long userId = getCurrentUserId();
        requireViewOrManager(userId);
        return payrollService.getTransactionsForUser(userId);
    }

    @GetMapping("/transactions/user/{userId}")
    public List<PayrollTransactionResponse> getUserTransactions(@PathVariable Long userId) {
        payrollService.requirePermission(getCurrentUserId(), PayrollPermissionCode.PAYROLL_MANAGER);
        return payrollService.getTransactionsForUser(userId);
    }

    @PostMapping("/transactions")
    public PayrollTransactionResponse addTransaction(@RequestBody PayrollTransactionRequest request) {
        Long actorId = getCurrentUserId();
        payrollService.requirePermission(actorId, PayrollPermissionCode.PAYROLL_MANAGER);
        return payrollService.addTransaction(actorId, request);
    }

    @PostMapping("/transactions/daily")
    public List<PayrollTransactionResponse> submitDailySalaryEntry(@RequestBody DailySalaryEntryRequest request) {
        Long actorId = getCurrentUserId();
        payrollService.requirePermission(actorId, PayrollPermissionCode.PAYROLL_MANAGER);
        return payrollService.submitDailySalaryEntry(actorId, request);
    }

    @PostMapping("/payments")
    public PayrollTransactionResponse processPayment(@RequestBody SalaryPaymentRequest request) {
        Long actorId = getCurrentUserId();
        payrollService.requirePermission(actorId, PayrollPermissionCode.PAYROLL_MANAGER);
        return payrollService.processPayment(actorId, request);
    }

    @GetMapping("/reports")
    public PayrollReportResponse getReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        Long userId = getCurrentUserId();
        if (!payrollService.hasPermission(userId, PayrollPermissionCode.PAYROLL_REPORT_VIEW)
                && !payrollService.hasPermission(userId, PayrollPermissionCode.PAYROLL_MANAGER)) {
            throw new SecurityException("Missing payroll permission: PAYROLL_REPORT_VIEW");
        }
        return payrollService.getReport(from, to);
    }

    @ExceptionHandler(SecurityException.class)
    public ResponseEntity<Map<String, String>> handleSecurity(SecurityException ex) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", ex.getMessage()));
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String, String>> handleBadRequest(RuntimeException ex) {
        return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
    }

    private void requireViewOrManager(Long userId) {
        if (!payrollService.hasPermission(userId, PayrollPermissionCode.PAYROLL_VIEW)
                && !payrollService.hasPermission(userId, PayrollPermissionCode.PAYROLL_MANAGER)) {
            throw new SecurityException("Missing payroll permission: PAYROLL_VIEW");
        }
    }

    private Long getCurrentUserId() {
        Object details = SecurityContextHolder.getContext().getAuthentication().getDetails();
        if (details instanceof Map) {
            Long userId = (Long) ((Map<?, ?>) details).get("userId");
            if (userId != null) return userId;
        }

        String username = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return userService.findByName(username).getId();
    }
}
