package com.captain.authservice.controller;

import com.captain.authservice.entity.User;
import com.captain.authservice.repository.UserRepository;
import com.captain.authservice.service.AuthService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;
import com.captain.authservice.security.JwtUtil;
import com.captain.authservice.dto.LoginRequest;
import com.captain.authservice.dto.AuthResponse;

@RestController
@RequestMapping("/auth")
public class AuthController {
    @Autowired
    private AuthService service;

    @Autowired
    private JwtUtil jwtUtil;

    @Autowired
    private UserRepository userRepository;

    // @Autowired
    // private DepartmentRepository departmentRepository;

    @PostMapping("/login")
    public AuthResponse login(@RequestBody LoginRequest request){
        return service.login(request.getUsername(), request.getPassword());
    }

    @PostMapping("/refresh")
    public Map<String,String> refresh(@RequestBody Map<String, String> body) {
        String refreshToken = body.get("refreshToken");
        if(refreshToken == null || !jwtUtil.validateToken(refreshToken) ||
           !"REFRESH".equals(jwtUtil.getType(refreshToken)) ){
            throw new RuntimeException("Invalid refresh token");
        }

        String username = jwtUtil.extractUsername(refreshToken);
        User user = userRepository.findActiveByName(username).orElseThrow(() -> new RuntimeException("User not found"));
        String newAccessToken = jwtUtil.generateToken(user.getId(), username, user.getRole(), user.getFullName());

        return Map.of("accessToken", newAccessToken);
    }

    @GetMapping("/account-status")
    public Map<String, Boolean> getAccountStatus(@RequestParam String username) {
        boolean active = userRepository.countActiveByName(username) > 0;
        return Map.of("active", active);
    }

    @GetMapping("/username")
    public List<Map<String, Object>> getAllUsernames(){
        List<User> users = userRepository.findActiveUsers();
        List<Map<String, Object>> names = new java.util.ArrayList<>();
        for(User user: users){
            Map<String, Object> obj = new java.util.HashMap<>();
            obj.put("id", user.getId());
            obj.put("name", user.getFullName());
            obj.put("role", user.getRole());
            obj.put("email", user.getEmail());
            obj.put("departmentId", user.getDepartmentId());
            obj.put("positionDescription", user.getPositionDescription());
            names.add(obj);
        }
        return names;
    }


    // @GetMapping("/departments")
    // public List<Department> getAllDepartments() {
    //     return departmentRepository.findAll();
    // }
}
