package com.captain.authservice.controller;

import com.captain.authservice.dto.UsersDto;
import com.captain.authservice.entity.User;
import com.captain.authservice.service.AuthService;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import com.captain.authservice.repository.UserRepository;

@RestController
@RequestMapping("/admin")
@org.springframework.transaction.annotation.Transactional
public class AdminController {

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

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
        if (userDetails.getPassword() != null && !userDetails.getPassword().isEmpty()) {
            user.setPassword(authService.encodePassword(userDetails.getPassword()));
        }
        user.setRole(userDetails.getRole());
        user.setDepartmentId(userDetails.getDepartmentId());
        user.setProfilePicture(userDetails.getProfilePicture());
        user.setPositionDescription(userDetails.getPositionDescription());
        user.setPrimaryNumber(userDetails.getPrimaryNumber());
        user.setSecondaryNumber(userDetails.getSecondaryNumber());
        user.setQrCodeData(userDetails.getQrCodeData());

        return userRepository.save(user);
    }

    @GetMapping("/users")
    public List<UsersDto> getAllUsers() {
        List<User> userList = userRepository.findActiveUsers();
        return mapUsers(userList);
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
        usersDto.setRole(user.getRole());
        usersDto.setDepartmentId(user.getDepartmentId());
        usersDto.setProfilePicture(user.getProfilePicture());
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
