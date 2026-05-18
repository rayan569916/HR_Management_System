package com.captain.requestservice.controller;

import com.captain.requestservice.entity.Notification;
import com.captain.requestservice.entity.User;
import com.captain.requestservice.entity.UserPushSubscription;
import com.captain.requestservice.repository.UserPushSubscriptionRepository;
import com.captain.requestservice.service.UserService;
import com.captain.requestservice.service.WebPushService;
import lombok.Data;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/requests/api/v1/notifications")
public class NotificationController {

    @Autowired
    private WebPushService webPushService;

    @Autowired
    private UserPushSubscriptionRepository subscriptionRepository;

    @Autowired
    private UserService userService;

    @GetMapping
    public ResponseEntity<List<Notification>> getUserNotifications() {
        // TODO: Implement fetching notifications for current user
        return ResponseEntity.ok().build();
    }

    @PutMapping("/{id}/read")
    public ResponseEntity<Void> markAsRead(@PathVariable Long id) {
        // TODO: Implement marking notification as read
        return ResponseEntity.ok().build();
    }

    @GetMapping("/vapid-public-key")
    public ResponseEntity<String> getVapidPublicKey() {
        return ResponseEntity.ok(webPushService.getPublicKey());
    }

    @PostMapping("/register-subscription")
    public ResponseEntity<Void> registerSubscription(@RequestBody PushSubscriptionDto dto) {
        String email = (String) org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        User currentUser = userService.findByEmail(email);

        Optional<UserPushSubscription> existingOpt = subscriptionRepository.findByEndpoint(dto.getEndpoint());
        
        if (existingOpt.isPresent()) {
            UserPushSubscription existing = existingOpt.get();
            existing.setUser(currentUser);
            existing.setActive(true);
            existing.setLastSeen(LocalDateTime.now());
            if (dto.getKeys() != null) {
                existing.setP256dh(dto.getKeys().getP256dh());
                existing.setAuth(dto.getKeys().getAuth());
            }
            subscriptionRepository.save(existing);
            System.out.println("🔄 PushSubscription: Remapped endpoint to user: " + currentUser.getEmail());
        } else {
            UserPushSubscription sub = UserPushSubscription.builder()
                    .endpoint(dto.getEndpoint())
                    .user(currentUser)
                    .isActive(true)
                    .lastSeen(LocalDateTime.now())
                    .p256dh(dto.getKeys() != null ? dto.getKeys().getP256dh() : null)
                    .auth(dto.getKeys() != null ? dto.getKeys().getAuth() : null)
                    .build();
            subscriptionRepository.save(sub);
            System.out.println("➕ PushSubscription: Created new subscription for user: " + currentUser.getEmail());
        }

        return ResponseEntity.ok().build();
    }

    @PostMapping("/unregister-subscription")
    public ResponseEntity<Void> unregisterSubscription(@RequestBody PushSubscriptionDto dto) {
        Optional<UserPushSubscription> existingOpt = subscriptionRepository.findByEndpoint(dto.getEndpoint());
        if (existingOpt.isPresent()) {
            UserPushSubscription existing = existingOpt.get();
            existing.setUser(null);
            existing.setActive(false);
            subscriptionRepository.save(existing);
            System.out.println("➖ PushSubscription: Unregistered endpoint from user session.");
        }
        return ResponseEntity.ok().build();
    }

    @Data
    public static class PushSubscriptionDto {
        private String endpoint;
        private KeysDto keys;
    }

    @Data
    public static class KeysDto {
        private String p256dh;
        private String auth;
    }
}
