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
import org.springframework.transaction.annotation.Transactional;

@RestController
@RequestMapping("/requests/notifications")
@Transactional(readOnly = true)
public class NotificationController {

    @Autowired
    private WebPushService webPushService;

    @Autowired
    private UserPushSubscriptionRepository subscriptionRepository;

    @Autowired
    private UserService userService;

    @Autowired
    private com.captain.requestservice.repository.ServiceRequestRepository serviceRequestRepository;

    @GetMapping
    public ResponseEntity<List<Notification>> getUserNotifications() {
        String username = (String) org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        User currentUser = userService.findByName(username);
        if (currentUser == null) {
            return ResponseEntity.status(401).build();
        }

        List<com.captain.requestservice.enums.RequestStatus> targetStatuses = java.util.Arrays.asList(
                com.captain.requestservice.enums.RequestStatus.PENDING_DEPARTMENT_APPROVAL,
                com.captain.requestservice.enums.RequestStatus.PENDING_ADMIN_APPROVAL,
                com.captain.requestservice.enums.RequestStatus.PENDING_SUPER_ADMIN_APPROVAL,
                com.captain.requestservice.enums.RequestStatus.APPROVED,
                com.captain.requestservice.enums.RequestStatus.USER_COMPLETED_WAITING_REQUESTER_APPROVAL,
                com.captain.requestservice.enums.RequestStatus.CLOSED,
                com.captain.requestservice.enums.RequestStatus.REOPENED);

        List<com.captain.requestservice.entity.ServiceRequest> requests = serviceRequestRepository.findByStatusIn(targetStatuses);
        List<Notification> notifications = new java.util.ArrayList<>();

        for (com.captain.requestservice.entity.ServiceRequest request : requests) {
            boolean matchesUser = false;
            String message = "";

            switch (request.getStatus()) {
                case PENDING_DEPARTMENT_APPROVAL:
                    if (request.getRequester() != null && request.getRequester().getDepartment() != null) {
                        boolean isManager = currentUser.getRole() == com.captain.requestservice.enums.Role.DEPARTMENT_MANAGER;
                        boolean sameDept = currentUser.getDepartment() != null && 
                                           currentUser.getDepartment().getId().equals(request.getRequester().getDepartment().getId());
                        if (isManager && sameDept) {
                            matchesUser = true;
                            message = request.getRequester().getFullName() + "-" + request.getTitle() + " - A service request is waiting for your action. Please review it.";
                        }
                    }
                    break;
                case PENDING_ADMIN_APPROVAL:
                    if (currentUser.getRole() == com.captain.requestservice.enums.Role.ADMINISTRATOR) {
                        matchesUser = true;
                        message =  request.getRequester().getFullName() + "-" + request.getTitle() + " - A service request is waiting for your action. Please review it.";
                    }
                    break;
                case PENDING_SUPER_ADMIN_APPROVAL:
                    if (currentUser.getRole() == com.captain.requestservice.enums.Role.SUPER_ADMIN) {
                        matchesUser = true;
                        message =  request.getRequester().getFullName() + "-" + request.getTitle() + " - A service request is waiting for your action. Please review it.";
                    }
                    break;
                case APPROVED:
                    if (request.getAssignee() != null && request.getAssignee().getId().equals(currentUser.getId())) {
                        matchesUser = true;
                        message =  request.getRequester().getFullName() + "-" + request.getTitle() + " - Your assigned request is APPROVED. Please start the project and update the status to IN_PROGRESS.";
                    }
                    break;
                case USER_COMPLETED_WAITING_REQUESTER_APPROVAL:
                    if (request.getRequester() != null && request.getRequester().getId().equals(currentUser.getId())) {
                        matchesUser = true;
                        message =  request.getRequester().getFullName() + "-" + request.getTitle() + " - The assignee marked this request complete. Please close or reopen it.";
                    }
                    break;
                case REOPENED:
                    if (request.getAssignee() != null && request.getAssignee().getId().equals(currentUser.getId())) {
                        matchesUser = true;
                        message =  request.getRequester().getFullName() + "-" + request.getTitle() + " - Please continue working on this request.";
                    }
                    break;
                case CLOSED:
                    if (request.getAssignee() != null && request.getAssignee().getId().equals(currentUser.getId())) {
                        matchesUser = true;
                        message =  request.getRequester().getFullName() + "-" + request.getTitle() + " - The requester accepted and closed this request.";
                    }
                    break;
            }

            if (matchesUser) {
                notifications.add(Notification.builder()
                        .id(request.getId())
                        .user(currentUser)
                        .message(message)
                        .type("ACTION_REQUIRED")
                        .isRead(false)
                        .createdAt(request.getUpdatedAt() != null ? request.getUpdatedAt() : request.getCreatedAt())
                        .build());
            }
        }

        return ResponseEntity.ok(notifications);
    }

    @Transactional(readOnly = false)
    @PutMapping("/{id}/read")
    public ResponseEntity<Void> markAsRead(@PathVariable Long id) {
        return ResponseEntity.ok().build();
    }

    @GetMapping("/vapid-public-key")
    public ResponseEntity<String> getVapidPublicKey() {
        return ResponseEntity.ok(webPushService.getPublicKey());
    }

    @Transactional(readOnly = false)
    @PostMapping("/register-subscription")
    public ResponseEntity<Void> registerSubscription(@RequestBody PushSubscriptionDto dto) {
        String username = (String) org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        User currentUser = userService.findByName(username);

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

    @Transactional(readOnly = false)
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
