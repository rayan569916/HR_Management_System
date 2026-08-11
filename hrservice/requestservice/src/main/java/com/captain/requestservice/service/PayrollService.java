package com.captain.requestservice.service;

import com.captain.requestservice.dto.PayrollDtos.*;
import com.captain.requestservice.entity.*;
import com.captain.requestservice.enums.PayrollPermissionCode;
import com.captain.requestservice.enums.PayrollTransactionType;
import com.captain.requestservice.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional
@RequiredArgsConstructor
public class PayrollService {
    private final UserRepository userRepository;
    private final PermissionRepository permissionRepository;
    private final UserPermissionRepository userPermissionRepository;
    private final EmployeeSalaryConfigurationRepository salaryConfigurationRepository;
    private final EmployeeWalletRepository walletRepository;
    private final PayrollTransactionRepository transactionRepository;

    public void requirePermission(Long userId, PayrollPermissionCode permission) {
        if (!hasPermission(userId, permission)) {
            throw new SecurityException("Missing payroll permission: " + permission);
        }
    }

    public boolean hasPermission(Long userId, PayrollPermissionCode permission) {
        return userPermissionRepository.existsByUserIdAndPermissionCode(userId, permission);
    }

    public List<PermissionResponse> getPermissions() {
        return permissionRepository.findAll().stream()
                .map(p -> new PermissionResponse(p.getId(), p.getCode(), p.getDescription()))
                .toList();
    }

    public UserPermissionResponse assignPermission(PermissionAssignmentRequest request) {
        User user = findUser(request.userId());
        Permission permission = permissionRepository.findByCode(request.code())
                .orElseThrow(() -> new RuntimeException("Permission not found: " + request.code()));

        userPermissionRepository.findByUserAndPermission(user, permission)
                .orElseGet(() -> userPermissionRepository.save(UserPermission.builder()
                        .user(user)
                        .permission(permission)
                        .build()));

        return getUserPermissions(user.getId());
    }

    public UserPermissionResponse removePermission(Long userId, PayrollPermissionCode code) {
        User user = findUser(userId);
        Permission permission = permissionRepository.findByCode(code)
                .orElseThrow(() -> new RuntimeException("Permission not found: " + code));
        userPermissionRepository.findByUserAndPermission(user, permission)
                .ifPresent(userPermissionRepository::delete);
        return getUserPermissions(userId);
    }

    @Transactional(readOnly = true)
    public List<UserPermissionResponse> searchUserPermissions(String search) {
        List<UserPermission> assignments = search == null || search.isBlank()
                ? userPermissionRepository.findAll()
                : userPermissionRepository.searchAssignments(search.trim());

        Map<User, List<PayrollPermissionCode>> grouped = assignments.stream()
                .collect(Collectors.groupingBy(
                        UserPermission::getUser,
                        LinkedHashMap::new,
                        Collectors.mapping(up -> up.getPermission().getCode(), Collectors.toList())
                ));

        return grouped.entrySet().stream()
                .map(entry -> toUserPermissionResponse(entry.getKey(), entry.getValue()))
                .toList();
    }

    @Transactional(readOnly = true)
    public UserPermissionResponse getUserPermissions(Long userId) {
        User user = findUser(userId);
        List<PayrollPermissionCode> permissions = userPermissionRepository.findByUserId(userId).stream()
                .map(up -> up.getPermission().getCode())
                .toList();
        return toUserPermissionResponse(user, permissions);
    }

    public SalaryConfigurationResponse configureSalary(SalaryConfigurationRequest request) {
        User user = findUser(request.userId());
        if (request.monthlySalary() == null) {
            throw new IllegalArgumentException("Monthly salary is required");
        }

        salaryConfigurationRepository.findFirstByUserIdAndActiveTrueOrderByEffectiveDateDesc(user.getId())
                .ifPresent(existing -> {
                    existing.setActive(false);
                    salaryConfigurationRepository.save(existing);
                });

        EmployeeSalaryConfiguration configuration = EmployeeSalaryConfiguration.builder()
                .user(user)
                .monthlySalary(request.monthlySalary())
                .effectiveDate(request.effectiveDate() != null ? request.effectiveDate() : LocalDate.now())
                .active(true)
                .entryTime(request.entryTime())
                .exitTime(request.exitTime())
                .workingHours(request.workingHours())
                .build();
        return toSalaryConfigurationResponse(salaryConfigurationRepository.save(configuration));
    }

    @Transactional(readOnly = true)
    public List<SalaryConfigurationResponse> getActiveSalaryConfigurations() {
        return salaryConfigurationRepository.findByActiveTrueOrderByUserFullNameAsc().stream()
                .map(this::toSalaryConfigurationResponse)
                .toList();
    }

    public List<PayrollTransactionResponse> submitDailySalaryEntry(Long actorId, DailySalaryEntryRequest request) {
        User user = findUser(request.userId());
        User actor = findUser(actorId);
        LocalDate date = request.date() != null ? request.date() : LocalDate.now();
        EmployeeSalaryConfiguration configuration = salaryConfigurationRepository
                .findFirstByUserIdAndActiveTrueOrderByEffectiveDateDesc(user.getId())
                .orElseThrow(() -> new RuntimeException("No active salary configuration for user: " + user.getId()));

        if (transactionRepository.existsByUserIdAndTransactionDateAndTransactionType(request.userId(), date, PayrollTransactionType.DAILY_SALARY)) {
            throw new RuntimeException("Daily salary already credited for user: " + user.getId());
        }

        List<PayrollTransactionResponse> created = new ArrayList<>();
        created.add(toTransactionResponse(createTransaction(user, actor, PayrollTransactionType.DAILY_SALARY,
                configuration.getDailySalary(), "Daily salary", request.remarks(), date, null, null)));

        if (isPositive(request.bonus())) {
            created.add(toTransactionResponse(createTransaction(user, actor, PayrollTransactionType.BONUS,
                    request.bonus(), request.bonusReason(), request.remarks(), date, null, null)));
        }
        if (isPositive(request.commission())) {
            created.add(toTransactionResponse(createTransaction(user, actor, PayrollTransactionType.COMMISSION,
                    request.commission(), request.commissionReason(), request.remarks(), date, null, null)));
        }
        if (isPositive(request.deduction())) {
            created.add(toTransactionResponse(createTransaction(user, actor, PayrollTransactionType.DEDUCTION,
                    request.deduction(), request.deductionReason(), request.remarks(), date, null, null)));
        }
        return created;
    }

    public PayrollTransactionResponse addTransaction(Long actorId, PayrollTransactionRequest request) {
        if (request.transactionType() == PayrollTransactionType.SALARY_PAYMENT) {
            throw new IllegalArgumentException("Use /payroll/payments to process salary payments");
        }
        if (!isPositive(request.amount())) {
            throw new IllegalArgumentException("Amount must be greater than zero");
        }

        LocalDate date = request.transactionDate() != null ? request.transactionDate() : LocalDate.now();

        if (transactionRepository.existsByUserIdAndTransactionDateAndTransactionType(request.userId(), date, PayrollTransactionType.DAILY_SALARY)) {
            throw new RuntimeException("Daily salary already credited for user: " + request.userId());
        }

        return toTransactionResponse(createTransaction(
                findUser(request.userId()),
                findUser(actorId),
                request.transactionType(),
                request.amount(),
                request.reason(),
                request.remarks(),
                request.transactionDate() != null ? request.transactionDate() : LocalDate.now(),
                null,
                null
        ));
    }

    public PayrollTransactionResponse processPayment(Long actorId, SalaryPaymentRequest request) {
        if (!isPositive(request.amount())) {
            throw new IllegalArgumentException("Payment amount must be greater than zero");
        }
        EmployeeWallet wallet = getOrCreateWallet(findUser(request.userId()));
        if (wallet.getPendingBalance().compareTo(request.amount()) < 0) {
            throw new IllegalArgumentException("Payment amount exceeds pending wallet balance");
        }

        return toTransactionResponse(createTransaction(
                wallet.getUser(),
                findUser(actorId),
                PayrollTransactionType.SALARY_PAYMENT,
                request.amount(),
                "Salary payment",
                request.remarks(),
                LocalDate.now(),
                request.paymentMethod(),
                request.referenceNumber()
        ));
    }

    @Transactional(readOnly = true)
    public WalletResponse getWallet(Long userId) {
        User user = findUser(userId);
        EmployeeWallet wallet = walletRepository.findByUserId(userId).orElseGet(() -> emptyWallet(user));
        Optional<EmployeeSalaryConfiguration> config = salaryConfigurationRepository
                .findFirstByUserIdAndActiveTrueOrderByEffectiveDateDesc(userId);
        LocalTime entryTime = config.map(EmployeeSalaryConfiguration::getEntryTime).orElse(null);
        LocalTime exitTime = config.map(EmployeeSalaryConfiguration::getExitTime).orElse(null);
        Double workingHours = config.map(EmployeeSalaryConfiguration::getWorkingHours).orElse(null);
        return toWalletResponse(wallet, entryTime, exitTime, workingHours);
    }

    @Transactional(readOnly = true)
    public List<WalletResponse> getWallets() {
        return userRepository.findActiveUsers().stream()
                .map(user -> {
                    EmployeeWallet wallet = walletRepository.findByUserId(user.getId()).orElseGet(() -> emptyWallet(user));
                    Optional<EmployeeSalaryConfiguration> config = salaryConfigurationRepository
                            .findFirstByUserIdAndActiveTrueOrderByEffectiveDateDesc(user.getId());
                    LocalTime entryTime = config.map(EmployeeSalaryConfiguration::getEntryTime).orElse(null);
                    LocalTime exitTime = config.map(EmployeeSalaryConfiguration::getExitTime).orElse(null);
                    Double workingHours = config.map(EmployeeSalaryConfiguration::getWorkingHours).orElse(null);
                    return toWalletResponse(wallet, entryTime, exitTime, workingHours);
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PayrollTransactionResponse> getTransactionsForUser(Long userId) {
        return transactionRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toTransactionResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PayrollReportResponse getReport(LocalDate from, LocalDate to) {
        LocalDate reportFrom = from != null ? from : LocalDate.now().withDayOfMonth(1);
        LocalDate reportTo = to != null ? to : LocalDate.now();
        BigDecimal daily = sum(PayrollTransactionType.DAILY_SALARY, reportFrom, reportTo);
        BigDecimal bonus = sum(PayrollTransactionType.BONUS, reportFrom, reportTo);
        BigDecimal commission = sum(PayrollTransactionType.COMMISSION, reportFrom, reportTo);
        BigDecimal deduction = sum(PayrollTransactionType.DEDUCTION, reportFrom, reportTo);
        BigDecimal payments = sum(PayrollTransactionType.SALARY_PAYMENT, reportFrom, reportTo);
        return new PayrollReportResponse(
                reportFrom,
                reportTo,
                daily,
                bonus,
                commission,
                deduction,
                payments,
                daily.add(bonus).add(commission).subtract(deduction)
        );
    }

    private PayrollTransaction createTransaction(
            User user,
            User actor,
            PayrollTransactionType type,
            BigDecimal amount,
            String reason,
            String remarks,
            LocalDate transactionDate,
            String paymentMethod,
            String referenceNumber
    ) {
        PayrollTransaction transaction = transactionRepository.save(PayrollTransaction.builder()
                .user(user)
                .createdBy(actor)
                .transactionType(type)
                .amount(amount)
                .reason(reason)
                .remarks(remarks)
                .transactionDate(transactionDate)
                .paymentMethod(paymentMethod)
                .referenceNumber(referenceNumber)
                .build());
        applyWalletTransaction(user, type, amount);
        return transaction;
    }

    private void applyWalletTransaction(User user, PayrollTransactionType type, BigDecimal amount) {
        EmployeeWallet wallet = getOrCreateWallet(user);
        switch (type) {
            case DAILY_SALARY -> wallet.setPendingBalance(wallet.getPendingBalance().add(amount));
            case BONUS -> {
                wallet.setPendingBalance(wallet.getPendingBalance().add(amount));
                wallet.setBonusTotal(wallet.getBonusTotal().add(amount));
            }
            case COMMISSION -> {
                wallet.setPendingBalance(wallet.getPendingBalance().add(amount));
                wallet.setCommissionTotal(wallet.getCommissionTotal().add(amount));
            }
            case DEDUCTION -> {
                wallet.setPendingBalance(wallet.getPendingBalance().subtract(amount));
                wallet.setDeductionTotal(wallet.getDeductionTotal().add(amount));
            }
            case SALARY_PAYMENT -> {
                wallet.setPendingBalance(wallet.getPendingBalance().subtract(amount));
                wallet.setPaidBalance(wallet.getPaidBalance().add(amount));
            }
        }
        walletRepository.save(wallet);
    }

    private EmployeeWallet getOrCreateWallet(User user) {
        return walletRepository.findByUserId(user.getId())
                .orElseGet(() -> walletRepository.save(emptyWallet(user)));
    }

    private EmployeeWallet emptyWallet(User user) {
        return EmployeeWallet.builder()
                .user(user)
                .pendingBalance(BigDecimal.ZERO)
                .paidBalance(BigDecimal.ZERO)
                .bonusTotal(BigDecimal.ZERO)
                .commissionTotal(BigDecimal.ZERO)
                .deductionTotal(BigDecimal.ZERO)
                .build();
    }

    private BigDecimal sum(PayrollTransactionType type, LocalDate from, LocalDate to) {
        BigDecimal value = transactionRepository.sumByTypeBetween(type, from, to);
        return value != null ? value : BigDecimal.ZERO;
    }

    private boolean isPositive(BigDecimal value) {
        return value != null && value.compareTo(BigDecimal.ZERO) > 0;
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found with id: " + userId));
    }

    private SalaryConfigurationResponse toSalaryConfigurationResponse(EmployeeSalaryConfiguration configuration) {
        return new SalaryConfigurationResponse(
                configuration.getId(),
                configuration.getUser().getId(),
                employeeName(configuration.getUser()),
                configuration.getMonthlySalary(),
                configuration.getDailySalary(),
                configuration.getEffectiveDate(),
                configuration.isActive(),
                configuration.getEntryTime(),
                configuration.getExitTime(),
                configuration.getWorkingHours()
        );
    }

    private PayrollTransactionResponse toTransactionResponse(PayrollTransaction transaction) {
        return new PayrollTransactionResponse(
                transaction.getId(),
                transaction.getUser().getId(),
                employeeName(transaction.getUser()),
                transaction.getTransactionType(),
                transaction.getAmount(),
                transaction.getReason(),
                transaction.getRemarks(),
                transaction.getPaymentMethod(),
                transaction.getReferenceNumber(),
                transaction.getTransactionDate(),
                transaction.getCreatedAt()
        );
    }

    private WalletResponse toWalletResponse(EmployeeWallet wallet, LocalTime entryTime, LocalTime exitTime, Double workingHours) {
        return new WalletResponse(
                wallet.getUser().getId(),
                employeeName(wallet.getUser()),
                wallet.getPendingBalance(),
                wallet.getPaidBalance(),
                wallet.getBonusTotal(),
                wallet.getCommissionTotal(),
                wallet.getDeductionTotal(),
                wallet.getUpdatedAt(),
                entryTime,
                exitTime,
                workingHours
        );
    }

    private UserPermissionResponse toUserPermissionResponse(User user, List<PayrollPermissionCode> permissions) {
        return new UserPermissionResponse(
                user.getId(),
                employeeName(user),
                user.getEmail(),
                permissions
        );
    }

    private String employeeName(User user) {
        if (user.getFullName() != null && !user.getFullName().isBlank()) {
            return user.getFullName();
        }
        return user.getName();
    }
}
