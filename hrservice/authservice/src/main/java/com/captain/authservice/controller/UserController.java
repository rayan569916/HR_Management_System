package com.captain.authservice.controller;

import com.captain.authservice.entity.User;
import com.captain.authservice.service.AuthService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import com.captain.authservice.repository.UserRepository;
import com.captain.authservice.dto.UsersDto;

@RestController
@RequestMapping("/users")
@org.springframework.transaction.annotation.Transactional
public class UserController {

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

    @GetMapping("/me")
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public UsersDto getCurrentUser() {
        String username = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findActiveByName(username).orElseThrow(() -> new RuntimeException("User not found"));
        return mapToDto(user);
    }

    @GetMapping("/{id}/avatar")
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public org.springframework.http.ResponseEntity<byte[]> getAvatar(@PathVariable Long id) {
        User user = userRepository.findById(id).orElseThrow(() -> new RuntimeException("User not found"));
        byte[] image = user.getProfilePicture();
        if (image == null) {
            return org.springframework.http.ResponseEntity.notFound().build();
        }
        return org.springframework.http.ResponseEntity.ok()
            .contentType(org.springframework.http.MediaType.IMAGE_JPEG)
            .body(image);
    }

    @PutMapping("/profile")
    public UsersDto updateProfile(@RequestBody User userDetails) {
        String username = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findActiveByName(username).orElseThrow(() -> new RuntimeException("User not found"));
        
        // Update allowed fields
        if (userDetails.getFullName() != null) {
            user.setFullName(userDetails.getFullName());
        }
        if (userDetails.getEmail() != null) {
            user.setEmail(userDetails.getEmail());
        }
        if (userDetails.getPassword() != null && !userDetails.getPassword().isEmpty()) {
            user.setPassword(authService.encodePassword(userDetails.getPassword()));
        }
        if (userDetails.getProfilePicture() != null) {
            user.setProfilePicture(userDetails.getProfilePicture());
        }

        if (userDetails.getPrimaryNumber() != null) {
            user.setPrimaryNumber(userDetails.getPrimaryNumber());
        }
        if (userDetails.getSecondaryNumber() != null) {
            user.setSecondaryNumber(userDetails.getSecondaryNumber());
        }
        if (userDetails.getQrCodeData() != null) {
            user.setQrCodeData(userDetails.getQrCodeData());
        }
        // Role and Department are NOT updated here to prevent privilege escalation
        
        User savedUser = userRepository.save(user);
        return mapToDto(savedUser);
    }

    private UsersDto mapToDto(User user) {
        UsersDto dto = new UsersDto();
        if (user.getId() != null) dto.setId(user.getId().intValue());
        dto.setEmail(user.getEmail());
        dto.setFullName(user.getFullName());
        dto.setRole(user.getRole());
        dto.setDepartmentId(user.getDepartmentId());
        dto.setPositionDescription(user.getPositionDescription());
        dto.setDeleted(user.isDeleted());
        dto.setPrimaryNumber(user.getPrimaryNumber());
        dto.setSecondaryNumber(user.getSecondaryNumber());
        dto.setQrCodeData(user.getQrCodeData());
        return dto;
    }
}
