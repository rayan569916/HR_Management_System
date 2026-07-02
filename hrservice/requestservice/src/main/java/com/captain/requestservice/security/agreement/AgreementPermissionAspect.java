package com.captain.requestservice.security.agreement;

import com.captain.requestservice.enums.PayrollPermissionCode;
import com.captain.requestservice.repository.UserPermissionRepository;
import lombok.RequiredArgsConstructor;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.util.Map;

@Aspect
@Component
@RequiredArgsConstructor
public class AgreementPermissionAspect {

    private final UserPermissionRepository userPermissionRepository;

    @Before("@annotation(requiresAgreementPermission)")
    public void checkPermission(JoinPoint joinPoint, RequiresAgreementPermission requiresAgreementPermission) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not authenticated");
        }

        Long userId = extractUserId(authentication);
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User ID not found in token");
        }

        PayrollPermissionCode[] requiredPermissions = requiresAgreementPermission.value();
        boolean hasPermission = false;
        
        for (PayrollPermissionCode code : requiredPermissions) {
            if (userPermissionRepository.existsByUserIdAndPermissionCode(userId, code)) {
                hasPermission = true;
                break;
            }
        }

        if (!hasPermission) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "User does not have required agreement permission");
        }
    }

    private Long extractUserId(Authentication authentication) {
        if (authentication.getDetails() instanceof Map) {
            Map<?, ?> details = (Map<?, ?>) authentication.getDetails();
            if (details.containsKey("userId")) {
                Object userIdObj = details.get("userId");
                if (userIdObj instanceof Number) {
                    return ((Number) userIdObj).longValue();
                } else if (userIdObj instanceof String) {
                    return Long.valueOf((String) userIdObj);
                }
            }
        }
        return null;
    }
}
