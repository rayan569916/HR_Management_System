package com.captain.authservice.service;

import com.captain.authservice.entity.User;
import com.captain.authservice.repository.UserRepository;
import com.captain.authservice.security.JwtUtil;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.Map;

import com.captain.authservice.dto.AuthResponse;

@Service
public class AuthService {
    @Autowired
    private UserRepository repo;

    @PersistenceContext
    private EntityManager entityManager;

    @Autowired
    private JwtUtil jwtUtil;


    private BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public User processOAuthLogin(String email) {
        return repo.findByEmail(email).orElse(null);
    }

    @org.springframework.transaction.annotation.Transactional
    public void saveUser(User user) {
        repo.save(user);
    }

    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public User getUserByEmail(String email) {
        return repo.findActiveByEmail(email).orElseThrow(() -> new RuntimeException("User not found"));
    }

    public String encodePassword(String password) {
        return encoder.encode(password);
    }

    @org.springframework.transaction.annotation.Transactional
    public User register(User user) {
        if (repo.findByEmail(user.getEmail()).isPresent()) {
            throw new RuntimeException("User with this email already exists");
        }
        if (user.getName() == null || user.getName().isEmpty()) {
            user.setName(user.getEmail().split("@")[0]);
        }
        user.setPassword(encoder.encode(user.getPassword()));
        user.setProvider("LOCAL");
        user.setDeleted(false);
        user.setDeletedAt(null);
        return repo.save(user);
    }

    @Transactional
    public void permanentlyDeleteUser(Long userId) {
        // 1. Unassign from tasks (don't delete requests assigned to them)
        entityManager.createNativeQuery("UPDATE service_requests SET assignee_id = NULL WHERE assignee_id = :uid")
                .setParameter("uid", userId).executeUpdate();

        // 2. Delete user-level dependencies
        entityManager.createNativeQuery("DELETE FROM user_push_subscriptions WHERE user_id = :uid")
                .setParameter("uid", userId).executeUpdate();
        entityManager.createNativeQuery("DELETE FROM notifications WHERE user_id = :uid")
                .setParameter("uid", userId).executeUpdate();
        entityManager.createNativeQuery("DELETE FROM task_progress WHERE updated_by = :uid")
                .setParameter("uid", userId).executeUpdate();
        entityManager.createNativeQuery("DELETE FROM request_comments WHERE user_id = :uid")
                .setParameter("uid", userId).executeUpdate();
        entityManager.createNativeQuery("DELETE FROM request_attachments WHERE uploaded_by = :uid")
                .setParameter("uid", userId).executeUpdate();
        entityManager.createNativeQuery("DELETE FROM approval_history WHERE approver_id = :uid")
                .setParameter("uid", userId).executeUpdate();

        // 3. Delete all data tied to requests created by this user
        // (notifications has no request_id column — user_id delete above already covers them)
        entityManager.createNativeQuery(
                "DELETE FROM task_progress WHERE request_id IN (SELECT id FROM service_requests WHERE requester_id = :uid)")
                .setParameter("uid", userId).executeUpdate();
        entityManager.createNativeQuery(
                "DELETE FROM request_comments WHERE request_id IN (SELECT id FROM service_requests WHERE requester_id = :uid)")
                .setParameter("uid", userId).executeUpdate();
        entityManager.createNativeQuery(
                "DELETE FROM request_attachments WHERE request_id IN (SELECT id FROM service_requests WHERE requester_id = :uid)")
                .setParameter("uid", userId).executeUpdate();
        entityManager.createNativeQuery(
                "DELETE FROM approval_history WHERE request_id IN (SELECT id FROM service_requests WHERE requester_id = :uid)")
                .setParameter("uid", userId).executeUpdate();

        // 4. Delete the user's service requests and finally the user record
        entityManager.createNativeQuery("DELETE FROM service_requests WHERE requester_id = :uid")
                .setParameter("uid", userId).executeUpdate();
        entityManager.createNativeQuery("DELETE FROM users WHERE id = :uid")
                .setParameter("uid", userId).executeUpdate();
    }


    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public AuthResponse login(String username, String password) {
        User user = repo.findActiveByName(username)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (user.isDeleted()) {
            throw new RuntimeException("This account has been disabled. Please contact administrator.");
        }

        if (user.getPassword() == null || user.getPassword().isEmpty()) {
            if ("GOOGLE".equals(user.getProvider())) {
                throw new RuntimeException("This account is linked with Google. Please use 'Continue with Google'.");
            } else {
                throw new RuntimeException("No password set for this account. Please contact administrator.");
            }
        }

        if (!encoder.matches(password, user.getPassword())) {
            throw new RuntimeException("Invalid email or password");
        }

        if (user.is2faEnabled()) {
            String tempToken = jwtUtil.generateTempToken(user.getEmail());
            return new AuthResponse(null, null, tempToken,null);
        }
        String accessToken = jwtUtil.generateToken(user.getId(), user.getEmail(), user.getRole(), user.getFullName());
        String refreshToken = jwtUtil.generateRefreshToken(user.getEmail());
        Map <String, Object> userMap = new HashMap<>();
        userMap.put("email", user.getEmail());
        userMap.put("role", user.getRole());
        userMap.put("fullName", user.getFullName());
        userMap.put("profilePicture", user.getProfilePicture());

        return new AuthResponse(accessToken, refreshToken, null,userMap);
    }
}
