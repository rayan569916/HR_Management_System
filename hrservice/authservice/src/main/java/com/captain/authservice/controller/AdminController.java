package com.captain.authservice.controller;

import com.captain.authservice.dto.UsersDto;
import com.captain.authservice.entity.User;
import com.captain.authservice.service.AuthService;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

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
        user.setEmail(userDetails.getEmail());
        user.setFullName(userDetails.getFullName());
        if (userDetails.getPassword() != null && !userDetails.getPassword().isEmpty()) {
            user.setPassword(authService.encodePassword(userDetails.getPassword()));
        }
        user.setRole(userDetails.getRole());
        user.setDepartmentId(userDetails.getDepartmentId());
        user.setProfilePicture(userDetails.getProfilePicture());
        user.setPositionDescription(userDetails.getPositionDescription());
        user.setPositionDescription(userDetails.getPositionDescription());

        return userRepository.save(user);
    }

    @GetMapping("/users")
    public List<UsersDto> getAllUsers() {
        List<User> userList = userRepository.findAll();
        List<UsersDto> usersDtoList = new ArrayList<>();
        for (User user : userList) {
            UsersDto usersDto = new UsersDto();
            usersDto.setId(user.getId().intValue());
            usersDto.setEmail(user.getEmail());
            usersDto.setFullName(user.getFullName());
            usersDto.setRole(user.getRole());
            usersDto.setDepartmentId(user.getDepartmentId());
            usersDto.setProfilePicture(user.getProfilePicture());
            usersDto.setPositionDescription(user.getPositionDescription());
            usersDtoList.add(usersDto);
        }
        return usersDtoList;
    }
}
