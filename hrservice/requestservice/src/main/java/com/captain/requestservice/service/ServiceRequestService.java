package com.captain.requestservice.service;

import com.captain.requestservice.entity.ServiceRequest;
import com.captain.requestservice.enums.RequestStatus;
import com.captain.requestservice.repository.ServiceRequestRepository;

import com.captain.requestservice.dto.ApprovalStatsDto;
import com.captain.requestservice.dto.HistoryDto;
import com.captain.requestservice.dto.MyRequestsDto;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class ServiceRequestService {

    @Autowired
    private ServiceRequestRepository repository;

    @Autowired
    private com.captain.requestservice.repository.DepartmentRepository departmentRepository;

    @Autowired
    private com.captain.requestservice.repository.UserRepository userRepository;

    @Autowired
    private com.captain.requestservice.repository.RequestCommentRepository requestCommentRepository;

    @Autowired
    private com.captain.requestservice.repository.TaskProgressRepository taskProgressRepository;

    @Autowired
    private WebPushService webPushService;

    private void sendWorkflowNotification(ServiceRequest request) {
        try {
            if (request.getStatus() == RequestStatus.APPROVED) {
                if (request.getAssignee() != null) {
                    webPushService.sendPush(
                        request.getAssignee().getId(),
                        "New Task Assigned",
                        "You have been assigned: '" + request.getTitle() + "'",
                        "/dashboard/tasks/my-tasks"
                    );
                }
            } else if (request.getStatus() == RequestStatus.PENDING_DEPARTMENT_APPROVAL) {
                if (request.getRequester() != null && request.getRequester().getDepartment() != null) {
                    List<com.captain.requestservice.entity.User> managers = userRepository.findByRoleAndDepartmentId(
                        com.captain.requestservice.enums.Role.DEPARTMENT_MANAGER,
                        request.getRequester().getDepartment().getId()
                    );
                    for (com.captain.requestservice.entity.User m : managers) {
                        webPushService.sendPush(
                            m.getId(),
                            "Approval Required",
                            "A task created by " + request.getRequester().getFullName() + " requires department manager approval.",
                            "/dashboard/approval-screen"
                        );
                    }
                }
            } else if (request.getStatus() == RequestStatus.PENDING_ADMIN_APPROVAL) {
                List<com.captain.requestservice.entity.User> admins = userRepository.findByRole(com.captain.requestservice.enums.Role.ADMINISTRATOR);
                for (com.captain.requestservice.entity.User a : admins) {
                    webPushService.sendPush(
                        a.getId(),
                        "Admin Action Required",
                        "A request requires administrator authorization.",
                        "/dashboard/approval-screen"
                    );
                }
            } else if (request.getStatus() == RequestStatus.PENDING_SUPER_ADMIN_APPROVAL) {
                List<com.captain.requestservice.entity.User> superAdmins = userRepository.findByRole(com.captain.requestservice.enums.Role.SUPER_ADMIN);
                for (com.captain.requestservice.entity.User sa : superAdmins) {
                    webPushService.sendPush(
                        sa.getId(),
                        "Super Admin Action Required",
                        "A request requires final super admin approval.",
                        "/dashboard/approval-screen"
                    );
                }
            }
        } catch (Exception e) {
            System.err.println("⚠️ Notification Trigger Failed: " + e.getMessage());
        }
    }

    public ServiceRequest createRequest(com.captain.requestservice.dto.CreateServiceRequestDto dto, String requesterEmail) {
        com.captain.requestservice.entity.User requester = userRepository.findByEmail(requesterEmail)
                .orElseThrow(() -> new RuntimeException("Requester not found"));

        ServiceRequest request = new ServiceRequest();
        request.setTitle(dto.getTitle());
        request.setDescription(dto.getDescription());
        request.setPriority(dto.getPriority());
        
        if (dto.getDueDate() != null) {
            request.setDueDate(dto.getDueDate().atStartOfDay());
        }

        request.setRequester(requester);
        
        if (dto.getDepartment() != null) {
            request.setDepartment(departmentRepository.findById(dto.getDepartment())
                    .orElseThrow(() -> new RuntimeException("Department not found")));
        }

        if (dto.getAssignee() != null) {
            request.setAssignee(userRepository.findById(dto.getAssignee()).orElse(null));
        }

        request.setStatus(RequestStatus.PENDING_DEPARTMENT_APPROVAL);

        if (requester.getRole() == com.captain.requestservice.enums.Role.SUPER_ADMIN) {
            request.setStatus(RequestStatus.APPROVED);
        } else if (requester.getRole() == com.captain.requestservice.enums.Role.ADMINISTRATOR) {
            request.setStatus(RequestStatus.PENDING_SUPER_ADMIN_APPROVAL);
        } else if (requester.getRole() == com.captain.requestservice.enums.Role.DEPARTMENT_MANAGER) {
            if (request.getAssignee() != null && request.getDepartment() != null && requester.getDepartment() != null) {
                if (request.getDepartment().getId().equals(requester.getDepartment().getId()) && 
                    request.getAssignee().getDepartment() != null && 
                    request.getAssignee().getDepartment().getId().equals(request.getDepartment().getId())) {
                    request.setStatus(RequestStatus.APPROVED);
                }
            }
        }

        ServiceRequest saved = repository.save(request);
        sendWorkflowNotification(saved);
        return saved;
    }

    public ApprovalStatsDto getApprovalStats(String role, Long currentUserId) {
        List<RequestStatus> reviewedStatuses = List.of(
            RequestStatus.APPROVED, RequestStatus.REJECTED_BY_MANAGER,
            RequestStatus.REJECTED_BY_ADMIN, RequestStatus.REJECTED_BY_SUPER_ADMIN,
            RequestStatus.IN_PROGRESS, RequestStatus.USER_COMPLETED_WAITING_REQUESTER_APPROVAL, RequestStatus.CLOSED
        );
        List<RequestStatus> approvedStatuses = List.of(
            RequestStatus.APPROVED, RequestStatus.IN_PROGRESS,
            RequestStatus.USER_COMPLETED_WAITING_REQUESTER_APPROVAL, RequestStatus.CLOSED
        );
        LocalDateTime todayStart = LocalDate.now().atStartOfDay();
        LocalDateTime todayEnd = LocalDate.now().atTime(23, 59, 59);

        if ("department".equals(role) || "DEPARTMENT_MANAGER".equals(role)) {
            com.captain.requestservice.entity.User manager = userRepository.findById(currentUserId).orElseThrow();
            if (manager.getDepartment() == null) return new ApprovalStatsDto(0, 0, 0);
            Long deptId = manager.getDepartment().getId();
            long pending = repository.countByStatusAndRequesterDepartmentId(RequestStatus.PENDING_DEPARTMENT_APPROVAL, deptId);
            long approvedToday = repository.countByDepartmentIdAndStatusInAndUpdatedAtBetween(deptId, approvedStatuses, todayStart, todayEnd);
            long totalReviewed = repository.countByDepartmentIdAndStatusIn(deptId, reviewedStatuses);
            return new ApprovalStatsDto(pending, approvedToday, totalReviewed);
        } else if ("admin".equals(role) || "ADMINISTRATOR".equals(role)) {
            long pending = repository.countByStatus(RequestStatus.PENDING_ADMIN_APPROVAL);
            long approvedToday = repository.countByStatusInAndUpdatedAtBetween(approvedStatuses, todayStart, todayEnd);
            long totalReviewed = repository.countByStatusIn(reviewedStatuses);
            return new ApprovalStatsDto(pending, approvedToday, totalReviewed);
        } else if ("super_admin".equals(role) || "SUPER_ADMIN".equals(role)) {
            long pending = repository.countByStatus(RequestStatus.PENDING_SUPER_ADMIN_APPROVAL);
            long approvedToday = repository.countByStatusInAndUpdatedAtBetween(approvedStatuses, todayStart, todayEnd);
            long totalReviewed = repository.countByStatusIn(reviewedStatuses);
            return new ApprovalStatsDto(pending, approvedToday, totalReviewed);
        }
        return new ApprovalStatsDto(0, 0, 0);
    }

    public List<HistoryDto> getPendingApprovals(String role, Long currentUserId) {
        List<ServiceRequest> raw;
        if ("department".equals(role) || "DEPARTMENT_MANAGER".equals(role)) {
            com.captain.requestservice.entity.User manager = userRepository.findById(currentUserId).orElseThrow();
            if (manager.getDepartment() != null) {
                raw = repository.findByStatusAndRequesterDepartmentId(RequestStatus.PENDING_DEPARTMENT_APPROVAL, manager.getDepartment().getId());
            } else {
                return List.of();
            }
        } else if ("admin".equals(role) || "ADMINISTRATOR".equals(role)) {
            raw = repository.findByStatus(RequestStatus.PENDING_ADMIN_APPROVAL);
        } else if ("super_admin".equals(role) || "SUPER_ADMIN".equals(role)) {
            raw = repository.findByStatus(RequestStatus.PENDING_SUPER_ADMIN_APPROVAL);
        } else {
            return List.of();
        }
        return raw.stream().map(req -> toHistoryDto(req)).collect(java.util.stream.Collectors.toList());
    }

    public List<HistoryDto> getApprovalHistory(String role, Long currentUserId) {
        List<RequestStatus> historyStatuses = java.util.Arrays.asList(RequestStatus.values());
        
        if ("department".equals(role) || "DEPARTMENT_MANAGER".equals(role)) {
            com.captain.requestservice.entity.User manager = userRepository.findById(currentUserId).orElseThrow();
            if (manager.getDepartment() != null) {
                return repository.findByDepartmentIdAndStatusIn(manager.getDepartment().getId(), historyStatuses)
                    .stream().map(req -> toHistoryDto(req)).collect(java.util.stream.Collectors.toList());
            }
        } else if ("admin".equals(role) || "ADMINISTRATOR".equals(role) || "super_admin".equals(role) || "SUPER_ADMIN".equals(role)) {
            return repository.findByStatusIn(historyStatuses)
                .stream().map(req -> toHistoryDto(req)).collect(java.util.stream.Collectors.toList());
        }
        return List.of();
    }


    public List<MyRequestsDto> getMyRequests(Long userId) {
        return repository.findByRequesterId(userId).stream()
        .map(req -> {
            MyRequestsDto dto = new MyRequestsDto(
                req.getId(),
                req.getTitle(),
                req.getDescription(),
                req.getAssignee() != null ? req.getAssignee().getFullName() : null,
                req.getDepartment() != null ? req.getDepartment().getName() : null,
                req.getPriority().name(),
                req.getDueDate(),
                req.getStatus().name(),
                req.getCreatedAt(),
                null,
                null
            );
            dto.setRequestComments(requestCommentRepository.findByRequestId(req.getId()).stream()
                .map(c -> new com.captain.requestservice.dto.RequestCommentDto(c.getId(), c.getUser().getFullName(), c.getComment(), c.getCreatedAt())).toList());
            dto.setTaskProgress(taskProgressRepository.findByRequestId(req.getId()).stream()
                .map(p -> new com.captain.requestservice.dto.TaskProgressDto(p.getId(), p.getUpdatedBy().getFullName(), p.getProgressNote(), p.getCreatedAt())).toList());
            return dto;
        }).toList();
    }

    public List<HistoryDto> getMyTasks(Long userId) {
        return repository.findByAssigneeId(userId)
            .stream().map(req -> toHistoryDto(req)).collect(java.util.stream.Collectors.toList());
    }

    private HistoryDto toHistoryDto(ServiceRequest req) {
        HistoryDto hd = new HistoryDto();
        hd.setId(req.getId());
        hd.setTitle(req.getTitle());
        hd.setDescription(req.getDescription());
        hd.setRequesterName(req.getRequester() != null ? req.getRequester().getFullName() : null);
        hd.setAssignee(req.getAssignee() != null ? req.getAssignee().getFullName() : null);
        hd.setDepartment(req.getDepartment() != null ? req.getDepartment().getName() : null);
        hd.setPriority(req.getPriority().name());
        hd.setDueDate(req.getDueDate());
        hd.setStatus(req.getStatus().name());
        hd.setCreatedAt(req.getCreatedAt());
        hd.setRequestComments(requestCommentRepository.findByRequestId(req.getId()).stream()
            .map(c -> new com.captain.requestservice.dto.RequestCommentDto(c.getId(), c.getUser().getFullName(), c.getComment(), c.getCreatedAt())).toList());
        hd.setTaskProgress(taskProgressRepository.findByRequestId(req.getId()).stream()
            .map(p -> new com.captain.requestservice.dto.TaskProgressDto(p.getId(), p.getUpdatedBy().getFullName(), p.getProgressNote(), p.getCreatedAt())).toList());
        return hd;
    }

    public void approveRequest(Long id, String remarks) {
        ServiceRequest request = repository.findById(id).orElseThrow();
        if (request.getStatus() == RequestStatus.PENDING_DEPARTMENT_APPROVAL) {
            request.setStatus(RequestStatus.PENDING_ADMIN_APPROVAL);
        } else if (request.getStatus() == RequestStatus.PENDING_ADMIN_APPROVAL) {
            request.setStatus(RequestStatus.PENDING_SUPER_ADMIN_APPROVAL);
        } else if (request.getStatus() == RequestStatus.PENDING_SUPER_ADMIN_APPROVAL) {
            request.setStatus(RequestStatus.APPROVED);
        }
        
        if (remarks != null && !remarks.trim().isEmpty()) {
            com.captain.requestservice.entity.User user = getCurrentUser();
            com.captain.requestservice.entity.RequestComment comment = new com.captain.requestservice.entity.RequestComment();
            comment.setRequest(request);
            comment.setUser(user);
            comment.setComment(remarks);
            requestCommentRepository.save(comment);
        }
        
        // TODO: Save remarks if we add a field for it
        repository.save(request);
        sendWorkflowNotification(request);
    }

    public void rejectRequest(Long id, String remarks) {
        ServiceRequest request = repository.findById(id).orElseThrow();
        if (request.getStatus() == RequestStatus.PENDING_DEPARTMENT_APPROVAL) {
            request.setStatus(RequestStatus.REJECTED_BY_MANAGER);
        } else if (request.getStatus() == RequestStatus.PENDING_ADMIN_APPROVAL) {
            request.setStatus(RequestStatus.REJECTED_BY_ADMIN);
        } else if (request.getStatus() == RequestStatus.PENDING_SUPER_ADMIN_APPROVAL) {
            request.setStatus(RequestStatus.REJECTED_BY_SUPER_ADMIN);
        }
        
        if (remarks != null && !remarks.trim().isEmpty()) {
            com.captain.requestservice.entity.User user = getCurrentUser();
            com.captain.requestservice.entity.RequestComment comment = new com.captain.requestservice.entity.RequestComment();
            comment.setRequest(request);
            comment.setUser(user);
            comment.setComment(remarks);
            requestCommentRepository.save(comment);
        }
        
        repository.save(request);
        
        try {
            if (request.getRequester() != null) {
                webPushService.sendPush(
                    request.getRequester().getId(),
                    "Request Rejected",
                    "Your request '" + request.getTitle() + "' was rejected.",
                    "/dashboard/requests/my-requests"
                );
            }
        } catch (Exception ex) {
            System.err.println("⚠️ Rejection Push Notification Failed: " + ex.getMessage());
        }
    }

    public void startTask(Long id) {
        ServiceRequest request = repository.findById(id).orElseThrow();
        request.setStatus(RequestStatus.IN_PROGRESS);
        repository.save(request);
    }

    public void updateTaskProgress(Long id, String note) {
        ServiceRequest request = repository.findById(id).orElseThrow();
        System.out.println("Task " + id + " progress update: " + note);
        
        if (note != null && !note.trim().isEmpty()) {
            com.captain.requestservice.entity.TaskProgress progress = new com.captain.requestservice.entity.TaskProgress();
            progress.setRequest(request);
            progress.setUpdatedBy(getCurrentUser());
            progress.setProgressNote(note);
            taskProgressRepository.save(progress);
        }
        
        repository.save(request);
    }

    private com.captain.requestservice.entity.User getCurrentUser() {
        Object principal = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        if (principal instanceof String) {
            return userRepository.findByEmail((String) principal).orElseThrow(() -> new RuntimeException("User not found"));
        }
        throw new RuntimeException("Could not determine current user");
    }

    public void completeTask(Long id) {
        ServiceRequest request = repository.findById(id).orElseThrow();
        request.setStatus(RequestStatus.USER_COMPLETED_WAITING_REQUESTER_APPROVAL);
        addTaskProgress(request, getCurrentUser(), "Marked complete. Waiting for requester approval.");
        repository.save(request);
        sendRequesterCompletionNotification(request);
    }

    public void confirmCompletion(Long id, String feedback) {
        ServiceRequest request = repository.findById(id).orElseThrow();
        request.setStatus(RequestStatus.CLOSED);
        addRequestComment(request, getCurrentUser(), feedback, "Requester closed the request.");
        repository.save(request);
        sendAssigneeStatusNotification(
            request,
            "Request Closed",
            "The requester closed '" + request.getTitle() + "'.",
            "/dashboard/tasks/my-tasks"
        );
    }

    public void reopenRequest(Long id, String reason) {
        ServiceRequest request = repository.findById(id).orElseThrow();
        request.setStatus(RequestStatus.IN_PROGRESS);
        addRequestComment(request, getCurrentUser(), reason, "Requester reopened the request.");
        addTaskProgress(request, getCurrentUser(), "Request reopened by requester: " + normalizeComment(reason, "No reason provided."));
        repository.save(request);
        sendAssigneeStatusNotification(
            request,
            "Request Reopened",
            "The requester reopened '" + request.getTitle() + "'. Please continue the work.",
            "/dashboard/tasks/my-tasks"
        );
    }

    private void addRequestComment(ServiceRequest request, com.captain.requestservice.entity.User user, String commentText, String fallbackText) {
        com.captain.requestservice.entity.RequestComment comment = new com.captain.requestservice.entity.RequestComment();
        comment.setRequest(request);
        comment.setUser(user);
        comment.setComment(normalizeComment(commentText, fallbackText));
        requestCommentRepository.save(comment);
    }

    private void addTaskProgress(ServiceRequest request, com.captain.requestservice.entity.User user, String progressNote) {
        com.captain.requestservice.entity.TaskProgress progress = new com.captain.requestservice.entity.TaskProgress();
        progress.setRequest(request);
        progress.setUpdatedBy(user);
        progress.setProgressNote(progressNote);
        taskProgressRepository.save(progress);
    }

    private String normalizeComment(String text, String fallbackText) {
        return text != null && !text.trim().isEmpty() ? text.trim() : fallbackText;
    }

    private void sendRequesterCompletionNotification(ServiceRequest request) {
        try {
            if (request.getRequester() != null) {
                webPushService.sendPush(
                    request.getRequester().getId(),
                    "Requester Approval Needed",
                    "Your request '" + request.getTitle() + "' was marked complete. Please close or reopen it.",
                    "/dashboard/requests/my-requests"
                );
            }
        } catch (Exception ex) {
            System.err.println("Completion Push Notification Failed: " + ex.getMessage());
        }
    }

    private void sendAssigneeStatusNotification(ServiceRequest request, String title, String body, String actionUrl) {
        try {
            if (request.getAssignee() != null) {
                webPushService.sendPush(request.getAssignee().getId(), title, body, actionUrl);
            }
        } catch (Exception ex) {
            System.err.println("Assignee Push Notification Failed: " + ex.getMessage());
        }
    }
}
