package com.captain.requestservice.config;

import com.captain.requestservice.entity.Permission;
import com.captain.requestservice.entity.User;
import com.captain.requestservice.entity.UserPermission;
import com.captain.requestservice.enums.PayrollPermissionCode;
import com.captain.requestservice.enums.Role;
import com.captain.requestservice.repository.PermissionRepository;
import com.captain.requestservice.repository.UserPermissionRepository;
import com.captain.requestservice.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.List;

@Component
@RequiredArgsConstructor
public class PayrollDataInitializer implements CommandLineRunner {
    private final PermissionRepository permissionRepository;
    private final UserPermissionRepository userPermissionRepository;
    private final UserRepository userRepository;

    @Override
    @Transactional
    public void run(String... args) {
        seedPermissions();
        seedInitialSuperAdminAssignments();
    }

    private void seedPermissions() {
        // Dynamically seed ALL enum values so new codes never cause orElseThrow() crashes on startup
        for (PayrollPermissionCode code : PayrollPermissionCode.values()) {
            saveIfMissing(code, code.name().replace("_", " ").toLowerCase());
        }
    }

    private void saveIfMissing(PayrollPermissionCode code, String description) {
        permissionRepository.findByCode(code)
                .orElseGet(() -> permissionRepository.save(Permission.builder()
                        .code(code)
                        .description(description)
                        .build()));
    }

    private void seedInitialSuperAdminAssignments() {
        List<User> superAdmins = userRepository.findByRole(Role.SUPER_ADMIN);
        Arrays.stream(PayrollPermissionCode.values()).forEach(code -> {
            Permission permission = permissionRepository.findByCode(code).orElseThrow();
            superAdmins.forEach(user -> userPermissionRepository.findByUserAndPermission(user, permission)
                    .orElseGet(() -> userPermissionRepository.save(UserPermission.builder()
                            .user(user)
                            .permission(permission)
                            .build())));
        });
    }
}
