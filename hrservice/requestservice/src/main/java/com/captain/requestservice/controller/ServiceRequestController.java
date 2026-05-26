package com.captain.requestservice.controller;

import com.captain.requestservice.dto.CreateServiceRequestDto;
import com.captain.requestservice.entity.ServiceRequest;
import com.captain.requestservice.service.ServiceRequestService;
import com.captain.requestservice.dto.MyRequestsDto;
import com.captain.requestservice.dto.HistoryDto;
import com.captain.requestservice.dto.ApprovalStatsDto;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/requests")
public class ServiceRequestController {

    @Autowired
    private ServiceRequestService service;

    @Autowired
    private com.captain.requestservice.service.UserService userService;

    @PostMapping
    public ResponseEntity<List<Long>> createRequest(@RequestBody CreateServiceRequestDto dto) {
        String email = (String) org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        List<ServiceRequest> savedRequests = service.createRequests(dto, email);
        return ResponseEntity.ok(savedRequests.stream().map(ServiceRequest::getId).toList());
    }

    @GetMapping
    public ResponseEntity<List<ServiceRequest>> getRequests() {
        // TODO: Implement with filters and pagination
        return ResponseEntity.ok().build();
    }

    @GetMapping("/my")
    public ResponseEntity<List<MyRequestsDto>> getMyRequests() {
        return ResponseEntity.ok(service.getMyRequests(getCurrentUserId())); 
    }

    @GetMapping("/tasks/my")
    public ResponseEntity<List<HistoryDto>> getMyTasks() {
        return ResponseEntity.ok(service.getMyTasks(getCurrentUserId()));
    }

    @GetMapping("/tasks/user/{userId}")
    public ResponseEntity<List<HistoryDto>> getUserTasks(@PathVariable Long userId) {
        return ResponseEntity.ok(service.getMyTasks(userId));
    }

    private Long getCurrentUserId() {
        Object details = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getDetails();
        if (details instanceof java.util.Map) {
            Long userId = (Long) ((java.util.Map<?, ?>) details).get("userId");
            if (userId != null) return userId;
        }
        
        // Fallback: look up by email if ID not in token
        String email = (String) org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return userService.findByEmail(email).getId();
    }

    @GetMapping("/approvals/{role}")
    public ResponseEntity<List<HistoryDto>> getPendingApprovals(@PathVariable String role) {
        System.out.println("Fetching pending approvals for role: " + role);
        List<HistoryDto> list = service.getPendingApprovals(role, getCurrentUserId());
        System.out.println("Found " + list.size() + " pending requests");
        return ResponseEntity.ok(list);
    }

    @GetMapping("/approvals/{role}/stats")
    public ResponseEntity<ApprovalStatsDto> getApprovalStats(@PathVariable String role) {
        return ResponseEntity.ok(service.getApprovalStats(role, getCurrentUserId()));
    }

    @GetMapping("/approvals/{role}/history")
    public ResponseEntity<List<HistoryDto>> getApprovalHistory(@PathVariable String role) {
        System.out.println("Fetching approval history for role: " + role);
        List<HistoryDto> list = service.getApprovalHistory(role, getCurrentUserId());
        return ResponseEntity.ok(list);
    }

    @PostMapping("/tasks/{id}/start")
    public ResponseEntity<Void> startTask(@PathVariable Long id) {
        service.startTask(id);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/tasks/{id}/progress")
    public ResponseEntity<Void> updateTaskProgress(@PathVariable Long id, @RequestBody java.util.Map<String, String> body) {
        service.updateTaskProgress(id, body.get("note"));
        return ResponseEntity.ok().build();
    }

    @PostMapping("/tasks/{id}/complete")
    public ResponseEntity<Void> completeTask(@PathVariable Long id) {
        service.completeTask(id);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/{id}/confirm")
    public ResponseEntity<Void> confirmCompletion(@PathVariable Long id, @RequestBody(required = false) java.util.Map<String, String> body) {
        service.confirmCompletion(id, body != null ? body.get("feedback") : null);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/{id}/reopen")
    public ResponseEntity<Void> reopenRequest(@PathVariable Long id, @RequestBody java.util.Map<String, String> body) {
        service.reopenRequest(id, body != null ? body.get("reason") : null);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/{id}")
    public ResponseEntity<ServiceRequest> getRequestById(@PathVariable Long id) {
        // TODO: Implement
        return ResponseEntity.ok().build();
    }

    @GetMapping("/{role}/total-tasks")
    public ResponseEntity<com.captain.requestservice.dto.DashboardStatsDto> getTotalTasks(@PathVariable String role) {
        return ResponseEntity.ok(service.getTotalTasks(role));
    }
}
