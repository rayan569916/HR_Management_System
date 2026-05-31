package com.captain.authservice.controller;

import com.captain.authservice.dto.UsersDto;
import com.captain.authservice.entity.User;
import com.captain.authservice.service.AuthService;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;

import jakarta.persistence.criteria.Predicate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;
import com.captain.authservice.repository.UserRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

@RestController
@RequestMapping("/admin")
@org.springframework.transaction.annotation.Transactional
public class AdminController {

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

    @PersistenceContext
    private EntityManager entityManager;

    @PostMapping("/users")
    public User createUser(@RequestBody User user) {
        return authService.register(user);
    }

    @PutMapping("/users/{id}")
    public User updateUser(@PathVariable Long id, @RequestBody User userDetails) {
        User user = userRepository.findById(id).orElseThrow(() -> new RuntimeException("User not found"));
        if (user.isDeleted()) {
            throw new RuntimeException("Restore this user before editing");
        }
        user.setEmail(userDetails.getEmail());
        user.setFullName(userDetails.getFullName());
        user.setName(userDetails.getName());
        if (userDetails.getPassword() != null && !userDetails.getPassword().isEmpty()) {
            user.setPassword(authService.encodePassword(userDetails.getPassword()));
        }
        user.setRole(userDetails.getRole());
        user.setDepartmentId(userDetails.getDepartmentId());
        if (userDetails.getProfilePicture() != null) {
            user.setProfilePicture(userDetails.getProfilePicture());
        }
        user.setPositionDescription(userDetails.getPositionDescription());
        user.setPrimaryNumber(userDetails.getPrimaryNumber());
        user.setSecondaryNumber(userDetails.getSecondaryNumber());
        user.setQrCodeData(userDetails.getQrCodeData());

        return userRepository.save(user);
    }

    @GetMapping("/users")
    public ResponseEntity<Page<UsersDto>> getAllUsers(
            @RequestParam(required = false) String roleFilter,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        Specification<User> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.or(
                cb.isFalse(root.get("deleted")),
                cb.isNull(root.get("deleted"))
            ));
            if (roleFilter != null && !roleFilter.isBlank()) {
                predicates.add(cb.equal(root.get("role"), roleFilter));
            }
            if (departmentId != null) {
                predicates.add(cb.equal(root.get("departmentId"), departmentId));
            }
            // Custom order for roles
            if (query.getResultType() != Long.class && query.getResultType() != long.class) {
                jakarta.persistence.criteria.Expression<Integer> roleOrder = cb.<Integer>selectCase()
                    .when(cb.equal(root.get("role"), "SUPER_ADMIN"), 1)
                    .when(cb.equal(root.get("role"), "ADMINISTRATOR"), 2)
                    .when(cb.equal(root.get("role"), "ADMINISTRATION_ASSISTANT"), 3)
                    .when(cb.equal(root.get("role"), "DEPARTMENT_MANAGER"), 4)
                    .when(cb.equal(root.get("role"), "EMPLOYEE"), 5)
                    .otherwise(6);
                
                query.orderBy(cb.asc(roleOrder), cb.asc(root.get("fullName")));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        PageRequest pageable = PageRequest.of(page, size);
        Page<User> userPage = userRepository.findAll(spec, pageable);
        List<UsersDto> dtos = userPage.getContent().stream().map(this::mapToDto).collect(Collectors.toList());
        return ResponseEntity.ok(new PageImpl<>(dtos, pageable, userPage.getTotalElements()));
    }

    @GetMapping({"/users/bin", "/users-bin"})
    public List<UsersDto> getDeletedUsers(Authentication authentication) {
        requireSuperAdmin(authentication);
        return mapUsers(userRepository.findDeletedUsers());
    }

    @DeleteMapping("/users/{id}")
    public UsersDto deleteUser(@PathVariable Long id, Authentication authentication) {
        return moveUserToBin(id, authentication);
    }

    @PatchMapping("/users/{id}/bin")
    public UsersDto moveUserToBin(@PathVariable Long id, Authentication authentication) {
        requireSuperAdmin(authentication);
        User user = userRepository.findById(id).orElseThrow(() -> new RuntimeException("User not found"));
        String currentEmail = authentication != null ? authentication.getName() : null;
        if (currentEmail != null && currentEmail.equalsIgnoreCase(user.getEmail())) {
            throw new RuntimeException("You cannot move your own account to the bin");
        }
        user.setDeleted(true);
        user.setDeletedAt(LocalDateTime.now());
        entityManager.createNativeQuery("DELETE FROM user_push_subscriptions WHERE user_id = :uid")
                .setParameter("uid", id).executeUpdate();
        return mapToDto(userRepository.save(user));
    }

    @PostMapping("/users/{id}/restore")
    public UsersDto restoreUser(@PathVariable Long id, Authentication authentication) {
        requireSuperAdmin(authentication);
        User user = userRepository.findById(id).orElseThrow(() -> new RuntimeException("User not found"));
        user.setDeleted(false);
        user.setDeletedAt(null);
        return mapToDto(userRepository.save(user));
    }

    @DeleteMapping("/users/{id}/permanent")
    public ResponseEntity<Void> permanentlyDeleteUser(@PathVariable Long id, Authentication authentication) {
        requireSuperAdmin(authentication);
        if (!userRepository.existsById(id)) {
            throw new RuntimeException("User not found");
        }
        authService.permanentlyDeleteUser(id);
        return ResponseEntity.noContent().build();
    }

    private List<UsersDto> mapUsers(List<User> userList) {
        List<UsersDto> usersDtoList = new ArrayList<>();
        for (User user : userList) {
            usersDtoList.add(mapToDto(user));
        }
        return usersDtoList;
    }

    private UsersDto mapToDto(User user) {
        UsersDto usersDto = new UsersDto();
        usersDto.setId(user.getId().intValue());
        usersDto.setEmail(user.getEmail());
        usersDto.setFullName(user.getFullName());
        usersDto.setName(user.getName());
        usersDto.setRole(user.getRole());
        usersDto.setDepartmentId(user.getDepartmentId());
        usersDto.setPositionDescription(user.getPositionDescription());
        usersDto.setDeleted(user.isDeleted());
        usersDto.setPrimaryNumber(user.getPrimaryNumber());
        usersDto.setSecondaryNumber(user.getSecondaryNumber());
        usersDto.setQrCodeData(user.getQrCodeData());
        return usersDto;
    }

    private void requireSuperAdmin(Authentication authentication) {
        boolean isSuperAdmin = authentication != null && authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_SUPER_ADMIN".equals(authority.getAuthority()));
        if (!isSuperAdmin) {
            throw new RuntimeException("Only SUPER_ADMIN can manage users");
        }
    }
}
