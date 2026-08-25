package com.captain.requestservice.controller;

import com.captain.requestservice.dto.CreateServiceRequestDto;
import com.captain.requestservice.entity.ServiceRequest;
import com.captain.requestservice.service.ServiceRequestService;
import com.captain.requestservice.dto.MyRequestsDto;
import com.captain.requestservice.dto.HistoryDto;
import com.captain.requestservice.dto.ApprovalStatsDto;
import com.captain.requestservice.dto.RequestCommentDto;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Path;
import java.nio.file.Paths;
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
        String username = (String) org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        List<ServiceRequest> savedRequests = service.createRequests(dto, username);
        return ResponseEntity.ok(savedRequests.stream().map(ServiceRequest::getId).toList());
    }

    @GetMapping
    public ResponseEntity<List<ServiceRequest>> getRequests() {
        // TODO: Implement with filters and pagination
        return ResponseEntity.ok().build();
    }

    @GetMapping("/my")
    public ResponseEntity<org.springframework.data.domain.Page<com.captain.requestservice.dto.MyRequestsDto>> getMyRequests(
            @RequestParam(required = false) String statusFilter,
            @RequestParam(required = false) String departmentFilter,
            @RequestParam(required = false) String userFilter,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) Long requestId
        ) {
        org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(
            page, size, org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "createdAt")
        );
        return ResponseEntity.ok(service.getMyRequests(getCurrentUserId(), statusFilter, departmentFilter, userFilter, pageable, requestId));
    }

    @GetMapping("/tasks/my")
    public ResponseEntity<org.springframework.data.domain.Page<HistoryDto>> getMyTasks(
            @RequestParam(required = false) String statusFilter,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) Long requestId) {
        org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(
            page, size, org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "createdAt")
        );
        return ResponseEntity.ok(service.getMyTasks(getCurrentUserId(), statusFilter, pageable, requestId));
    }

    @GetMapping("/tasks/user/{userId}")
    public ResponseEntity<List<HistoryDto>> getUserTasks(@PathVariable Long userId) {
        return ResponseEntity.ok(service.getMyTasks(userId));
    }   

    private String getUserRole(Long userId) {
        return userService.findById(userId).getRole().name();
    }

    private Long getCurrentUserId() {
        Object details = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getDetails();
        if (details instanceof java.util.Map) {
            Long userId = (Long) ((java.util.Map<?, ?>) details).get("userId");
            if (userId != null) return userId;
        }
        
        // Fallback: look up by username if ID not in token
        String username = (String) org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return userService.findByName(username).getId();
    }

    @GetMapping("/approvals/{role}")
    public ResponseEntity<org.springframework.data.domain.Page<HistoryDto>> getPendingApprovals(
            @PathVariable String role,
            @RequestParam(required = false) String departmentFilter,
            @RequestParam(required = false) String userFilter,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(
            page, size, org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "createdAt")
        );
        return ResponseEntity.ok(service.getPendingApprovals(role, getCurrentUserId(), departmentFilter, userFilter, pageable));
    }

    @GetMapping("/approvals/{role}/stats")
    public ResponseEntity<ApprovalStatsDto> getApprovalStats(@PathVariable String role) {
        return ResponseEntity.ok(service.getApprovalStats(role, getCurrentUserId()));
    }

    @GetMapping("/approvals/{role}/history")
    public ResponseEntity<org.springframework.data.domain.Page<HistoryDto>> getApprovalHistory(
            @PathVariable String role,
            @RequestParam(required = false) String statusFilter,
            @RequestParam(required = false) String departmentFilter,
            @RequestParam(required = false) String userFilter,
            @RequestParam(required = false) String myRoleFilter,
            @RequestParam(required = false) Long requestId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        
        org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(
            page, size, org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "createdAt")
        );
        org.springframework.data.domain.Page<HistoryDto> result = service.getApprovalHistory(
            role, getCurrentUserId(), statusFilter, departmentFilter, userFilter, myRoleFilter, pageable,requestId
        );
        return ResponseEntity.ok(result);
    }

    @PostMapping("/tasks/{id}/start")
    public ResponseEntity<Void> startTask(@PathVariable Long id, @RequestBody(required = false) java.util.Map<String, String> body) {
        service.startTask(id, body != null ? body.get("note") : null);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/tasks/{id}/progress")
    public ResponseEntity<Void> updateTaskProgress(@PathVariable Long id, @RequestBody java.util.Map<String, String> body) {
        service.updateTaskProgress(id, body.get("note"));
        return ResponseEntity.ok().build();
    }

    @PostMapping("/tasks/{id}/complete")
    public ResponseEntity<Void> completeTask(@PathVariable Long id, @RequestBody(required = false) java.util.Map<String, String> body) {
        service.completeTask(id, body != null ? body.get("note") : null);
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

    @PostMapping("/{id}/delete")
    public ResponseEntity<Void> deleteRequest(@PathVariable Long id, @RequestBody java.util.Map<String, String> body) {
        String userRole = getUserRole(getCurrentUserId());
        if (!userRole.equals("SUPER_ADMIN")) {
            return ResponseEntity.status(403).build();
        }
        service.deleteRequest(id, body != null ? body.get("reason") : null);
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

    // ─── Chat / Comments ───────────────────────────────────────────────────────

    @GetMapping("/{id}/comments")
    public ResponseEntity<List<RequestCommentDto>> getComments(@PathVariable Long id) {
        return ResponseEntity.ok(service.getComments(id));
    }

    @PostMapping(value = "/{id}/comment", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Void> addComment(
            @PathVariable Long id,
            @RequestParam(required = false) String comment,
            @RequestParam(name = "file", required = false) MultipartFile file) {
        service.addCommentWithAttachment(id, getCurrentUserId(), comment, file);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/comments/{commentId}/attachment")
    public ResponseEntity<Resource> getCommentAttachment(@PathVariable Long commentId) {
        try {
            com.captain.requestservice.entity.RequestComment comment = service.getCommentAttachment(commentId);
            if (comment == null) {
                return ResponseEntity.notFound().build();
            }

            Resource resource = null;
            byte[] data = comment.getAttachmentData();

            if (comment.getAttachmentPath() != null && !comment.getAttachmentPath().isEmpty()) {
                Path filePath = Paths.get(comment.getAttachmentPath()).toAbsolutePath().normalize();
                resource = new UrlResource(filePath.toUri());
                if (!resource.exists()) {
                    return ResponseEntity.notFound().build();
                }
            } else if (data != null) {
                resource = new org.springframework.core.io.ByteArrayResource(data);
            } else {
                return ResponseEntity.notFound().build();
            }

            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + comment.getAttachmentFileName() + "\"")
                    .contentType(MediaType.parseMediaType(comment.getAttachmentContentType() != null ? comment.getAttachmentContentType() : "application/octet-stream"))
                    .body(resource);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }
}
