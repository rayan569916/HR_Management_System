package com.captain.requestservice.service;

import com.captain.requestservice.entity.ServiceRequest;
import com.captain.requestservice.enums.RequestStatus;
import com.captain.requestservice.repository.ServiceRequestRepository;

import com.captain.requestservice.dto.MyRequestsDto;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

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
    private WebPushService webPushService;

    private void sendWorkflowNotification(ServiceRequest request) {
        try {
            if (request.getStatus() == RequestStatus.APPROVED) {
                if (request.getAssignee() != null) {
                    webPushService.sendPush(
                        request.getAssignee().getId(),
                        "New Task Assigned",
                        "You have been assigned: '" + request.getTitle() + "'",
                        "/dashboard/tasks"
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

        if (requester.getRole() == com.captain.requestservice.enums.Role.DEPARTMENT_MANAGER) {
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

    public List<ServiceRequest> getPendingApprovals(String role, Long currentUserId) {
        if ("department".equals(role) || "DEPARTMENT_MANAGER".equals(role)) {
            com.captain.requestservice.entity.User manager = userRepository.findById(currentUserId).orElseThrow();
            if (manager.getDepartment() != null) {
                return repository.findByStatusAndRequesterDepartmentId(RequestStatus.PENDING_DEPARTMENT_APPROVAL, manager.getDepartment().getId());
            } else {
                return List.of();
            }
        } else if ("admin".equals(role) || "ADMINISTRATOR".equals(role)) {
            return repository.findByStatus(RequestStatus.PENDING_ADMIN_APPROVAL);
        } else if ("super_admin".equals(role) || "SUPER_ADMIN".equals(role)) {
            return repository.findByStatus(RequestStatus.PENDING_SUPER_ADMIN_APPROVAL);
        }
        return List.of();
    }

    public List<ServiceRequest> getApprovalHistory(String role, Long currentUserId) {
        List<RequestStatus> historyStatuses = List.of(
            RequestStatus.APPROVED, RequestStatus.REJECTED_BY_MANAGER, 
            RequestStatus.REJECTED_BY_ADMIN, RequestStatus.REJECTED_BY_SUPER_ADMIN, 
            RequestStatus.IN_PROGRESS, RequestStatus.COMPLETED, RequestStatus.CLOSED
        );
        
        if ("department".equals(role) || "DEPARTMENT_MANAGER".equals(role)) {
            com.captain.requestservice.entity.User manager = userRepository.findById(currentUserId).orElseThrow();
            if (manager.getDepartment() != null) {
                return repository.findByDepartmentIdAndStatusIn(manager.getDepartment().getId(), historyStatuses);
            }
        } else if ("admin".equals(role) || "ADMINISTRATOR".equals(role) || "super_admin".equals(role) || "SUPER_ADMIN".equals(role)) {
            return repository.findByStatusIn(historyStatuses);
        }
        return List.of();
    }

    public List<MyRequestsDto> getMyRequests(Long userId) {
        return repository.findByRequesterId(userId).stream()
        .map(req -> new MyRequestsDto(
            req.getId(),
            req.getTitle(),
            req.getDescription(),
            req.getAssignee() != null ? req.getAssignee().getFullName() : null,
            req.getDepartment() != null ? req.getDepartment().getName() : null,
            req.getPriority().name(),
            req.getDueDate(),
            req.getStatus().name(),
            req.getCreatedAt()
        )).toList();
    }

    public List<ServiceRequest> getMyTasks(Long userId) {
        return repository.findByAssigneeId(userId);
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
        repository.save(request);
        
        try {
            if (request.getRequester() != null) {
                webPushService.sendPush(
                    request.getRequester().getId(),
                    "Request Rejected",
                    "Your request '" + request.getTitle() + "' was rejected.",
                    "/dashboard/requests"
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
        repository.save(request);
    }

    public void completeTask(Long id) {
        ServiceRequest request = repository.findById(id).orElseThrow();
        request.setStatus(RequestStatus.COMPLETED);
        repository.save(request);
    }
}
