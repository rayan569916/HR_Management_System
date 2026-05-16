package com.captain.requestservice.controller;

import com.captain.requestservice.entity.Notification;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {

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
}
