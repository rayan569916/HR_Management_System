package com.captain.authservice.service;

import com.warrenstrange.googleauth.*;
import org.springframework.stereotype.Service;
import com.captain.authservice.security.JwtUtil;
import com.captain.authservice.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import com.captain.authservice.entity.User;

import java.util.HashMap;
import java.util.Map;

@Service
public class TwoFactorService {

    @Autowired
    private JwtUtil jwtUtil;

    @Autowired
    private UserRepository userRepo;

    private final GoogleAuthenticator gAuth = new GoogleAuthenticator();

    public String generateSecret() {
        GoogleAuthenticatorKey key = gAuth.createCredentials();
        return key.getKey();
    }
    public boolean verifyCode(String secret, int code) {
        return gAuth.authorize(secret, code);
    }

    public String generateQrUrl(String email, String secret){
        return "otpauth://totp/HRApp:" + email +
                "?secret=" + secret +
                "&issuer=HRApp";
    }

    @org.springframework.transaction.annotation.Transactional
    public String enable2FA(String token){
        String username = jwtUtil.extractUsername(token);
        User user = userRepo.findActiveByName(username).orElseThrow();

        String secret = generateSecret();

        user.setSecret(secret);
        user.set2faEnabled(true);
        userRepo.save(user);

        return generateQrUrl(user.getEmail(), secret);
    }

    @org.springframework.transaction.annotation.Transactional
    public Map<String,Object> verifyOtp(String token, int code){
        if(!jwtUtil.validateToken(token) || !"TEMP".equals(jwtUtil.getType(token))){
            throw new RuntimeException("Invalid token");
        }

        String username = jwtUtil.extractUsername(token);
        User user = userRepo.findActiveByName(username).orElseThrow();

        boolean isValid = verifyCode(user.getSecret(), code);

        if(!isValid) {
            throw new RuntimeException("Invalid OTP");
        }
        String accessToken = jwtUtil.generateToken(user.getId(), user.getName(), user.getRole(), user.getFullName());
        String refreshToken = jwtUtil.generateRefreshToken(user.getName());

        Map <String, Object> userMap = new HashMap<>();
        userMap.put("email", user.getEmail());
        userMap.put("role", user.getRole());
        userMap.put("fullName", user.getFullName());
        userMap.put("profilePicture", user.getProfilePicture());

        return Map.of(
                "accessToken",accessToken,
                "refreshToken",refreshToken,
                "user",userMap);
    }
}