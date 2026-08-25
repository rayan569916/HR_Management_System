package com.captain.requestservice.service;

import com.captain.requestservice.entity.ServiceRequest;
import com.captain.requestservice.enums.RequestStatus;
import com.captain.requestservice.repository.ServiceRequestRepository;

import com.captain.requestservice.dto.ApprovalStatsDto;
import com.captain.requestservice.dto.HistoryDto;
import com.captain.requestservice.dto.MyRequestsDto;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.criteria.Predicate;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class ServiceRequestService {

    @Autowired
    private ServiceRequestRepository repository;

    @Autowired
    private com.captain.requestservice.repository.UserRepository userRepository;

    @Autowired
    private com.captain.requestservice.repository.RequestCommentRepository requestCommentRepository;

    @Autowired
    private com.captain.requestservice.repository.TaskProgressRepository taskProgressRepository;

    @Autowired
    private WebPushService webPushService;

    @PersistenceContext
    private EntityManager entityManager;

    @jakarta.annotation.PostConstruct
    @Transactional
    public void migrateTaskProgress() {
        try {
            Number count = (Number) entityManager.createNativeQuery("SELECT count(*) FROM task_progress").getSingleResult();
            if (count.longValue() > 0) {
                System.out.println("Migrating " + count + " task progress records to request comments...");
                entityManager.createNativeQuery(
                    "INSERT INTO request_comments (request_id, user_id, comment, created_at) " +
                    "SELECT request_id, updated_by, progress_note, created_at FROM task_progress"
                ).executeUpdate();
                
                entityManager.createNativeQuery("DELETE FROM task_progress").executeUpdate();
                System.out.println("Migration complete.");
            }
        } catch (Exception e) {
            System.err.println("Task progress migration skipped/failed: " + e.getMessage());
        }
    }

    public boolean isRejectableBy(ServiceRequest request, com.captain.requestservice.entity.User currentUser, String roleParam) {
        if (currentUser.getRole() == com.captain.requestservice.enums.Role.SUPER_ADMIN) {
            if (request.getStatus() != RequestStatus.APPROVED &&
                request.getStatus() != RequestStatus.IN_PROGRESS &&
                request.getStatus() != RequestStatus.USER_COMPLETED_WAITING_REQUESTER_APPROVAL) {
                return false;
            }
        } else {
            if (request.getStatus() != RequestStatus.APPROVED) {
                return false;
            }
        }

        com.captain.requestservice.entity.User requester = request.getRequester();
        if (requester == null) {
            return false;
        }

        com.captain.requestservice.enums.Role requesterRole = requester.getRole();
        com.captain.requestservice.entity.User assignee = request.getAssignee();
        com.captain.requestservice.enums.Role assigneeRole = assignee != null ? assignee.getRole() : null;

        String normalizedRole = roleParam != null ? roleParam.toLowerCase() : "";

        // ── Super Admin Approvals tab (checked FIRST — SUPER_ADMIN overrides all guards)
        if (normalizedRole.contains("super")) {
            // Only a SUPER_ADMIN can view/reject on this tab
            return currentUser.getRole() == com.captain.requestservice.enums.Role.SUPER_ADMIN;
        }

        // For all other tabs: if the requester is SUPER_ADMIN, no one else can reject.
        if (requesterRole == com.captain.requestservice.enums.Role.SUPER_ADMIN) {
            return false;
        }

        // ── Department Manager Approvals tab ──────────────────────────────────────
        if (normalizedRole.contains("department") || normalizedRole.contains("manager")) {

            if (currentUser.getRole() == com.captain.requestservice.enums.Role.SUPER_ADMIN) {
                return true; // SUPER_ADMIN can always act on the manager tab
            }

            if (currentUser.getRole() != com.captain.requestservice.enums.Role.DEPARTMENT_MANAGER) {
                return false;
            }

            Long mgrDeptId = currentUser.getDepartment() != null ? currentUser.getDepartment().getId() : null;
            if (mgrDeptId == null) return false;

            Long requesterDeptId = requester.getDepartment() != null ? requester.getDepartment().getId() : null;
            Long assigneeDeptId  = assignee  != null && assignee.getDepartment()  != null ? assignee.getDepartment().getId()  : null;

            boolean assigneeInMgrDept   = mgrDeptId.equals(assigneeDeptId);
            boolean assigneeIsManager   = assignee != null && assignee.getId().equals(currentUser.getId());
            boolean requesterIsEmployee = requesterRole == com.captain.requestservice.enums.Role.EMPLOYEE;

            // Case 1: requester=ADMINISTRATION_ASSISTANT, assignee=EMPLOYEE of mgr dept
            if (requesterRole == com.captain.requestservice.enums.Role.ADMINISTRATION_ASSISTANT && assigneeInMgrDept) {
                return true;
            }

            // Case 2: requester=DEPARTMENT_MANAGER (another dept), assignee=EMPLOYEE of mgr dept
            if (requesterRole == com.captain.requestservice.enums.Role.DEPARTMENT_MANAGER
                    && !mgrDeptId.equals(requesterDeptId)
                    && assigneeInMgrDept) {
                return true;
            }

            // Case 3: requester=EMPLOYEE (different dept), assignee=the DM himself
            if (requesterIsEmployee
                    && assigneeIsManager
                    && !mgrDeptId.equals(requesterDeptId)) {
                return true;
            }

            // Case 4 & 5: requester=EMPLOYEE (any dept), assignee=EMPLOYEE of mgr dept
            // Case 4: requester from different dept; Case 5: requester from same dept
            if (requesterIsEmployee && assigneeInMgrDept) {
                return true;
            }

            return false;
        }

        // ── Administrator Approvals tab ───────────────────────────────────────────
        if (normalizedRole.contains("admin") && !normalizedRole.contains("super")) {
            if (currentUser.getRole() != com.captain.requestservice.enums.Role.ADMINISTRATOR
                    && currentUser.getRole() != com.captain.requestservice.enums.Role.SUPER_ADMIN) {
                return false;
            }

            Long requesterDeptId = requester.getDepartment() != null ? requester.getDepartment().getId() : null;
            Long assigneeDeptId  = assignee  != null && assignee.getDepartment()  != null ? assignee.getDepartment().getId()  : null;
            // Two depts are considered "different" when at least one is null or they differ
            boolean differentDept = requesterDeptId == null || assigneeDeptId == null
                    || !requesterDeptId.equals(assigneeDeptId);

            // Cases 1–3: requester=ADMINISTRATION_ASSISTANT
            if (requesterRole == com.captain.requestservice.enums.Role.ADMINISTRATION_ASSISTANT) {
                return assigneeRole == com.captain.requestservice.enums.Role.ADMINISTRATOR
                    || assigneeRole == com.captain.requestservice.enums.Role.ADMINISTRATION_ASSISTANT
                    || assigneeRole == com.captain.requestservice.enums.Role.EMPLOYEE;
            }

            // Cases 4–7: requester=DEPARTMENT_MANAGER
            if (requesterRole == com.captain.requestservice.enums.Role.DEPARTMENT_MANAGER) {
                if (assigneeRole == com.captain.requestservice.enums.Role.ADMINISTRATOR
                        || assigneeRole == com.captain.requestservice.enums.Role.ADMINISTRATION_ASSISTANT
                        || assigneeRole == com.captain.requestservice.enums.Role.DEPARTMENT_MANAGER) {
                    return true; // Cases 4, 5, 6
                }
                // Case 7: assignee=EMPLOYEE of a DIFFERENT department
                if (assigneeRole == com.captain.requestservice.enums.Role.EMPLOYEE) {
                    return differentDept;
                }
                return false;
            }

            // Cases 8–11: requester=EMPLOYEE
            if (requesterRole == com.captain.requestservice.enums.Role.EMPLOYEE) {
                if (assigneeRole == com.captain.requestservice.enums.Role.ADMINISTRATOR
                        || assigneeRole == com.captain.requestservice.enums.Role.ADMINISTRATION_ASSISTANT
                        || assigneeRole == com.captain.requestservice.enums.Role.DEPARTMENT_MANAGER) {
                    return true; // Cases 8, 9, 10
                }
                // Case 11: assignee=EMPLOYEE of a DIFFERENT department
                if (assigneeRole == com.captain.requestservice.enums.Role.EMPLOYEE) {
                    return differentDept;
                }
                return false;
            }

            return false;
        }

        return false;
    }

    public boolean isRejectableBy(ServiceRequest request, com.captain.requestservice.entity.User currentUser) {
        return isRejectableBy(request, currentUser, "department") ||
               isRejectableBy(request, currentUser, "admin") ||
               isRejectableBy(request, currentUser, "super_admin");
    }

    private void sendWorkflowNotification(ServiceRequest request) {
        try {
            if (request.getStatus() == RequestStatus.APPROVED) {
                // 1. Notify Assignee
                if (request.getAssignee() != null) {
                    webPushService.sendPush(
                        request.getAssignee().getId(),
                        request.getRequester().getFullName() + " - " + request.getTitle(),
                        request.getDescription(),
                        "/dashboard/tasks/my-tasks"
                    );
                }

                // 2. Notify Reviewers who are authorized to reject it
                List<com.captain.requestservice.entity.User> potentialReviewers = userRepository.findAll();
                for (com.captain.requestservice.entity.User reviewer : potentialReviewers) {
                    if (isRejectableBy(request, reviewer)) {
                        webPushService.sendPush(
                            reviewer.getId(),
                            request.getRequester().getFullName() + " - " + request.getTitle(),
                            request.getDescription(),
                            "/dashboard/approval-screen"
                        );
                    }
                }
            }
        } catch (Exception e) {
            System.err.println("⚠️ Notification Trigger Failed: " + e.getMessage());
        }
    }

    @Transactional
    public List<ServiceRequest> createRequests(com.captain.requestservice.dto.CreateServiceRequestDto dto, String requesterUsername) {
        List<Long> assigneeIds = dto.getAssignees();
        if ((assigneeIds == null || assigneeIds.isEmpty()) && dto.getAssignee() != null) {
            assigneeIds = List.of(dto.getAssignee());
        }

        if (assigneeIds == null || assigneeIds.isEmpty()) {
            throw new RuntimeException("At least one assignee is required");
        }

        com.captain.requestservice.entity.User requester = userRepository.findByName(requesterUsername)
                .orElseThrow(() -> new RuntimeException("Requester not found: " + requesterUsername));

        List<ServiceRequest> requests = new ArrayList<>();
        for (Long assigneeId : assigneeIds) {
            requests.add(buildRequestForAssignee(dto, requester, assigneeId));
        }

        List<ServiceRequest> savedRequests = repository.saveAll(requests);
        for (ServiceRequest saved : savedRequests) {
            sendWorkflowNotification(saved);
        }

        return savedRequests;
    }

    public ServiceRequest createRequest(com.captain.requestservice.dto.CreateServiceRequestDto dto, String requesterEmail) {
        return createRequests(dto, requesterEmail).get(0);
    }

    private ServiceRequest buildRequestForAssignee(
            com.captain.requestservice.dto.CreateServiceRequestDto dto,
            com.captain.requestservice.entity.User requester,
            Long assigneeId) {
        com.captain.requestservice.entity.User assignee = userRepository.findById(assigneeId)
                .orElseThrow(() -> new RuntimeException("Assignee not found: " + assigneeId));

        if (assignee.getDepartment() == null) {
            throw new RuntimeException("Assignee " + assignee.getFullName() + " has no department assigned");
        }

        ServiceRequest request = new ServiceRequest();
        request.setTitle(dto.getTitle());
        request.setDescription(dto.getDescription());
        request.setPriority(dto.getPriority());
        
        if (dto.getDueDate() != null) {
            request.setDueDate(dto.getDueDate().atStartOfDay());
        }

        request.setRequester(requester);
        request.setDepartment(assignee.getDepartment());
        request.setAssignee(assignee);
        request.setStatus(RequestStatus.APPROVED);
        return request;
    }

    @Transactional(readOnly = true)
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
        // LocalDateTime todayStart = LocalDate.now().atStartOfDay();
        // LocalDateTime todayEnd = LocalDate.now().atTime(23, 59, 59);

        long pending = getPendingApprovals(role, currentUserId, null, null, org.springframework.data.domain.PageRequest.of(0, 1)).getTotalElements();

        if ("department".equals(role) || "DEPARTMENT_MANAGER".equals(role)) {
            com.captain.requestservice.entity.User manager = userRepository.findById(currentUserId).orElseThrow();
            if (manager.getDepartment() == null) return new ApprovalStatsDto(0, 0, 0);
            Long deptId = manager.getDepartment().getId();
            long approvedToday = repository.countByDepartmentIdAndStatusInAndUpdatedAtBetween(deptId, approvedStatuses);
            long totalReviewed = repository.countByDepartmentIdAndStatusIn(deptId, reviewedStatuses);
            return new ApprovalStatsDto(pending, approvedToday, totalReviewed);
        } else if ("admin".equals(role) || "ADMINISTRATOR".equals(role)) {
            long approvedToday = repository.countByStatusInAndUpdatedAtBetween(approvedStatuses);
            long totalReviewed = repository.countByStatusIn(reviewedStatuses);
            return new ApprovalStatsDto(pending, approvedToday, totalReviewed);
        } else if ("super_admin".equals(role) || "SUPER_ADMIN".equals(role)) {
            long approvedToday = repository.countByStatusInAndUpdatedAtBetween(approvedStatuses);
            long totalReviewed = repository.countByStatusIn(reviewedStatuses);
            return new ApprovalStatsDto(pending, approvedToday, totalReviewed);
        }
        return new ApprovalStatsDto(0, 0, 0);
    }

    @Transactional(readOnly = true)
    public Page<HistoryDto> getPendingApprovals(String role, Long currentUserId, String departmentFilter, String userFilter, Pageable pageable) {
        com.captain.requestservice.entity.User currentUser = userRepository.findById(currentUserId)
                .orElseThrow(() -> new RuntimeException("User not found"));

        // Role-scoped base: only APPROVED requests this role can act on
        Specification<ServiceRequest> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("status"), RequestStatus.APPROVED));

            // Department-scope for managers
            if (("department".equals(role) || "DEPARTMENT_MANAGER".equals(role)) && currentUser.getDepartment() != null) {
                predicates.add(cb.equal(root.get("department").get("id"), currentUser.getDepartment().getId()));
            }
            if (departmentFilter != null && !departmentFilter.trim().isEmpty()) {
                predicates.add(cb.equal(root.get("department").get("name"), departmentFilter));
            }
            if (userFilter != null && !userFilter.trim().isEmpty()) {
                Predicate req = cb.equal(root.get("requester").get("fullName"), userFilter);
                Predicate asgn = cb.equal(root.get("assignee").get("fullName"), userFilter);
                predicates.add(cb.or(req, asgn));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        // Fetch page and post-filter by role authorization
        // Since isRejectableBy is in-memory logic, we fetch all APPROVED (with DB filters applied)
        // then do role-check and wrap in a PageImpl
        org.springframework.data.domain.Pageable unpaged = org.springframework.data.domain.Pageable.unpaged();
        java.util.List<ServiceRequest> allMatching = repository.findAll(spec, org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "createdAt"));
        java.util.List<HistoryDto> filtered = allMatching.stream()
                .filter(req -> isRejectableBy(req, currentUser, role))
                .map(this::toHistoryDto)
                .collect(java.util.stream.Collectors.toList());

        int start = (int) pageable.getOffset();
        int end = Math.min(start + pageable.getPageSize(), filtered.size());
        java.util.List<HistoryDto> pageContent = start > filtered.size() ? java.util.List.of() : filtered.subList(start, end);
        return new org.springframework.data.domain.PageImpl<>(pageContent, pageable, filtered.size());
    }

    @Transactional(readOnly = true)
    public Page<HistoryDto> getApprovalHistory(
            String role, Long currentUserId, 
            String statusFilter, String departmentFilter, 
            String userFilter, String myRoleFilter, 
            Pageable pageable, Long requestId) {

        com.captain.requestservice.entity.User currentUser = userRepository.findById(currentUserId).orElseThrow();

        Specification<ServiceRequest> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            // Base role filtering
            if ("department".equals(role) || "DEPARTMENT_MANAGER".equals(role)) {
                if (currentUser.getDepartment() != null) {
                    predicates.add(cb.equal(root.get("department").get("id"), currentUser.getDepartment().getId()));
                } else {
                    predicates.add(cb.disjunction());
                }
            } else if (!("admin".equals(role) || "ADMINISTRATOR".equals(role) || "super_admin".equals(role) || "SUPER_ADMIN".equals(role))) {
                predicates.add(cb.disjunction());
            }

            // Dynamic Filters
            if (statusFilter != null && !statusFilter.trim().isEmpty()) {
                try {
                    predicates.add(cb.equal(root.get("status"), RequestStatus.valueOf(statusFilter)));
                } catch (Exception e) {}
            }
            if (departmentFilter != null && !departmentFilter.trim().isEmpty()) {
                predicates.add(cb.equal(root.get("department").get("name"), departmentFilter));
            }
            if (userFilter != null && !userFilter.trim().isEmpty()) {
                Predicate requesterMatch = cb.equal(root.get("requester").get("fullName"), userFilter);
                Predicate assigneeMatch = cb.equal(root.get("assignee").get("fullName"), userFilter);
                predicates.add(cb.or(requesterMatch, assigneeMatch));
            }
            if (myRoleFilter != null && !myRoleFilter.trim().isEmpty()) {
                if ("assignee".equals(myRoleFilter)) {
                    predicates.add(cb.equal(root.get("assignee").get("id"), currentUser.getId()));
                } else if ("requester".equals(myRoleFilter)) {
                    predicates.add(cb.equal(root.get("requester").get("id"), currentUser.getId()));
                }
            }

            if (requestId != null) {
                predicates.add(cb.equal(root.get("id"), requestId));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return repository.findAll(spec, pageable).map(this::toHistoryDto);
    }


    @Transactional(readOnly = true)
    public Page<MyRequestsDto> getMyRequests(Long userId, String statusFilter, String departmentFilter, String userFilter, Pageable pageable, Long requestId) {
        Specification<ServiceRequest> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("requester").get("id"), userId));

            if (statusFilter != null && !statusFilter.trim().isEmpty()) {
                try {
                    predicates.add(cb.equal(root.get("status"), RequestStatus.valueOf(statusFilter)));
                } catch (Exception ignored) {}
            }
            if (departmentFilter != null && !departmentFilter.trim().isEmpty()) {
                predicates.add(cb.equal(root.get("department").get("name"), departmentFilter));
            }
            if (userFilter != null && !userFilter.trim().isEmpty()) {
                predicates.add(cb.equal(root.get("assignee").get("fullName"), userFilter));
            }

            if (requestId != null && requestId > 0) {
                predicates.add(cb.equal(root.get("id"), requestId));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return repository.findAll(spec, pageable).map(req -> {
            MyRequestsDto dto = new MyRequestsDto(
                req.getId(),
                req.getTitle(),
                req.getDescription(),
                req.getAssignee() != null ? req.getAssignee().getFullName() : null,
                req.getAssignee() != null ? req.getAssignee().getId() : null,
                req.getDepartment() != null ? req.getDepartment().getName() : null,
                req.getPriority().name(),
                req.getDueDate(),
                req.getStatus().name(),
                req.getCreatedAt(),
                null,
                null
            );
            dto.setRequestComments(requestCommentRepository.findByRequestId(req.getId()).stream()
                .map(c -> new com.captain.requestservice.dto.RequestCommentDto(c.getId(), c.getUser().getFullName(), c.getComment(), c.getCreatedAt(), c.getAttachmentFileName(), c.getAttachmentFileName() != null ? "/api/requests/comments/" + c.getId() + "/attachment" : null)).toList());
            dto.setTaskProgress(taskProgressRepository.findByRequestId(req.getId()).stream()
                .map(p -> new com.captain.requestservice.dto.TaskProgressDto(p.getId(), p.getUpdatedBy().getFullName(), p.getProgressNote(), p.getCreatedAt())).toList());
            return dto;
        });
    }

    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<HistoryDto> getMyTasks(Long userId, String statusFilter, org.springframework.data.domain.Pageable pageable, Long requestId) {
        org.springframework.data.jpa.domain.Specification<ServiceRequest> spec = (root, query, cb) -> {
            java.util.List<jakarta.persistence.criteria.Predicate> predicates = new java.util.ArrayList<>();
            predicates.add(cb.equal(root.get("assignee").get("id"), userId));
            
            if (requestId != null && requestId > 0) {
                predicates.add(cb.equal(root.get("id"), requestId));
            }
            
            if (statusFilter != null && !statusFilter.isBlank()) {
                predicates.add(cb.equal(root.get("status"), com.captain.requestservice.enums.RequestStatus.valueOf(statusFilter)));
            }
            
            return cb.and(predicates.toArray(new jakarta.persistence.criteria.Predicate[0]));
        };
        
        return repository.findAll(spec, pageable).map(this::toHistoryDto);
    }

    @Transactional(readOnly = true)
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
        hd.setRequesterId(req.getRequester() != null ? req.getRequester().getId() : null);
        hd.setAssignee(req.getAssignee() != null ? req.getAssignee().getFullName() : null);
        hd.setAssigneeId(req.getAssignee() != null ? req.getAssignee().getId() : null);
        hd.setDepartment(req.getDepartment() != null ? req.getDepartment().getName() : null);
        hd.setPriority(req.getPriority().name());
        hd.setDueDate(req.getDueDate());
        hd.setStatus(req.getStatus().name());
        hd.setCreatedAt(req.getCreatedAt());
        hd.setRequestComments(requestCommentRepository.findByRequestId(req.getId()).stream()
            .map(c -> new com.captain.requestservice.dto.RequestCommentDto(c.getId(), c.getUser().getFullName(), c.getComment(), c.getCreatedAt(), c.getAttachmentFileName(), c.getAttachmentFileName() != null ? "/api/requests/comments/" + c.getId() + "/attachment" : null)).toList());
        hd.setTaskProgress(taskProgressRepository.findByRequestId(req.getId()).stream()
            .map(p -> new com.captain.requestservice.dto.TaskProgressDto(p.getId(), p.getUpdatedBy().getFullName(), p.getProgressNote(), p.getCreatedAt())).toList());
        
        com.captain.requestservice.entity.User currentUser = null;
        try {
            currentUser = getCurrentUser();
        } catch (Exception e) {
            // ignore
        }
        if (currentUser != null) {
            hd.setRejectable(isRejectableBy(req, currentUser));
        } else {
            hd.setRejectable(false);
        }

        return hd;
    }

    public void approveRequest(Long id, String remarks) {
        ServiceRequest request = repository.findById(id).orElseThrow();
        request.setStatus(RequestStatus.APPROVED);
        
        if (remarks != null && !remarks.trim().isEmpty()) {
            com.captain.requestservice.entity.User user = getCurrentUser();
            com.captain.requestservice.entity.RequestComment comment = new com.captain.requestservice.entity.RequestComment();
            comment.setRequest(request);
            comment.setUser(user);
            comment.setComment(remarks);
            requestCommentRepository.save(comment);
        }
        
        repository.save(request);
        sendWorkflowNotification(request);
    }

    @Transactional
    public void rejectRequest(Long id, String remarks) {
        ServiceRequest request = repository.findById(id).orElseThrow();
        com.captain.requestservice.entity.User currentUser = getCurrentUser();
        
        if (!isRejectableBy(request, currentUser)) {
            throw new RuntimeException("You are not authorized to reject this request.");
        }
        
        if (currentUser.getRole() == com.captain.requestservice.enums.Role.SUPER_ADMIN) {
            request.setStatus(RequestStatus.REJECTED_BY_SUPER_ADMIN);
        } else if (currentUser.getRole() == com.captain.requestservice.enums.Role.ADMINISTRATOR) {
            request.setStatus(RequestStatus.REJECTED_BY_ADMIN);
        } else if (currentUser.getRole() == com.captain.requestservice.enums.Role.DEPARTMENT_MANAGER) {
            request.setStatus(RequestStatus.REJECTED_BY_MANAGER);
        }
        
        if (remarks != null && !remarks.trim().isEmpty()) {
            com.captain.requestservice.entity.RequestComment comment = new com.captain.requestservice.entity.RequestComment();
            comment.setRequest(request);
            comment.setUser(currentUser);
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

    public void startTask(Long id, String note) {
        ServiceRequest request = repository.findById(id).orElseThrow();
        request.setStatus(RequestStatus.IN_PROGRESS);
        if (note != null && !note.trim().isEmpty()) {
            addRequestComment(request, getCurrentUser(), note, "Task started.");
        }
        repository.save(request);
    }

    @Transactional
    public void updateTaskProgress(Long id, String note) {
        ServiceRequest request = repository.findById(id).orElseThrow();
        System.out.println("Task " + id + " progress update: " + note);
        
        if (note != null && !note.trim().isEmpty()) {
            addRequestComment(request, getCurrentUser(), note, "Progress updated.");
        }
        
        repository.save(request);
    }

    private com.captain.requestservice.entity.User getCurrentUser() {
        Object principal = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        if (principal instanceof String) {
            return userRepository.findByName((String) principal).orElseThrow(() -> new RuntimeException("User not found: " + principal));
        }
        throw new RuntimeException("Could not determine current user");
    }

    @Transactional
    public void completeTask(Long id, String note) {
        ServiceRequest request = repository.findById(id).orElseThrow();
        request.setStatus(RequestStatus.USER_COMPLETED_WAITING_REQUESTER_APPROVAL);
        String finalNote = note != null && !note.trim().isEmpty() ? note : "Marked complete. Waiting for requester approval.";
        addRequestComment(request, getCurrentUser(), finalNote, "Marked complete. Waiting for requester approval.");
        repository.save(request);
        sendRequesterCompletionNotification(request);
    }

    @Transactional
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

    @Transactional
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

    @org.springframework.transaction.annotation.Transactional
    public void deleteRequest(Long id, String reason) {
        // Verify it exists first
        repository.findById(id).orElseThrow(() -> new RuntimeException("Request not found: " + id));

        // Delete all child FK rows in dependency order
        entityManager.createNativeQuery("DELETE FROM request_comments WHERE request_id = :id")
            .setParameter("id", id).executeUpdate();
        entityManager.createNativeQuery("DELETE FROM task_progress WHERE request_id = :id")
            .setParameter("id", id).executeUpdate();
        entityManager.createNativeQuery("DELETE FROM approval_history WHERE request_id = :id")
            .setParameter("id", id).executeUpdate();
        entityManager.createNativeQuery("DELETE FROM request_attachments WHERE request_id = :id")
            .setParameter("id", id).executeUpdate();

        // Now safe to delete the parent
        entityManager.createNativeQuery("DELETE FROM service_requests WHERE id = :id")
            .setParameter("id", id).executeUpdate();
    }

    private void addRequestComment(ServiceRequest request, com.captain.requestservice.entity.User user, String commentText, String fallbackText) {
        com.captain.requestservice.entity.RequestComment comment = new com.captain.requestservice.entity.RequestComment();
        comment.setRequest(request);
        comment.setUser(user);
        comment.setComment(normalizeComment(commentText, fallbackText));
        requestCommentRepository.save(comment);
    }

    @Transactional(readOnly = true)
    public java.util.List<com.captain.requestservice.dto.RequestCommentDto> getComments(Long requestId) {
        return requestCommentRepository.findByRequestId(requestId).stream()
            .map(c -> new com.captain.requestservice.dto.RequestCommentDto(
                c.getId(), c.getUser().getFullName(), c.getComment(),
                c.getCreatedAt(), c.getAttachmentFileName(), 
                c.getAttachmentFileName() != null ? "/requests/comments/" + c.getId() + "/attachment" : null))
            .toList();
    }

    @Transactional
    public void addCommentWithAttachment(Long requestId, Long userId, String commentText, org.springframework.web.multipart.MultipartFile file) {
        ServiceRequest request = repository.findById(requestId)
                .orElseThrow(() -> new RuntimeException("Request not found"));
        com.captain.requestservice.entity.User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));
        
        com.captain.requestservice.entity.RequestComment comment = new com.captain.requestservice.entity.RequestComment();
        comment.setRequest(request);
        comment.setUser(user);
        comment.setComment(commentText != null ? commentText : "");
        
        if (file != null && !file.isEmpty()) {
            try {
                comment.setAttachmentFileName(file.getOriginalFilename());
                comment.setAttachmentContentType(file.getContentType());
                
                String uploadDir = "uploads/chats/";
                java.nio.file.Path dir = java.nio.file.Paths.get(uploadDir).toAbsolutePath();
                java.nio.file.Files.createDirectories(dir);
                String fileName = java.util.UUID.randomUUID() + "_" + file.getOriginalFilename();
                java.nio.file.Path target = dir.resolve(fileName);
                java.nio.file.Files.copy(file.getInputStream(), target, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
                
                comment.setAttachmentPath(uploadDir + fileName);
                // No longer compressing and storing inside DB:
                // comment.setAttachmentData(compressBytes(file.getBytes()));
            } catch (java.io.IOException e) {
                throw new RuntimeException("Failed to read file", e);
            }
        }
        
        requestCommentRepository.save(comment);

        // Send push notification based on who commented
        if (!request.getRequester().getId().equals(userId)) {
            webPushService.sendPush(request.getRequester().getId(), 
                "New comment from " + user.getFullName(), 
                comment.getComment(), 
                "/dashboard/requests/my-requests");
        }
        if (!request.getAssignee().getId().equals(userId)) {
            webPushService.sendPush(request.getAssignee().getId(), 
                "New comment from " + user.getFullName(), 
                comment.getComment(), 
                "/dashboard/tasks/my-tasks");
        }
    }

    private void addTaskProgress(ServiceRequest request, com.captain.requestservice.entity.User user, String progressNote) {
        addRequestComment(request, user, progressNote, progressNote);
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

    @Transactional(readOnly = true)
    public com.captain.requestservice.dto.DashboardStatsDto getTotalTasks(String role) {
        com.captain.requestservice.dto.DashboardStatsDto stats = new com.captain.requestservice.dto.DashboardStatsDto();
        try {
            com.captain.requestservice.entity.User currentUser = getCurrentUser();
            Long currentUserId = currentUser.getId();
            Long departmentId = currentUser.getDepartment() != null ? currentUser.getDepartment().getId() : null;

            long totalRequests;
            if (role.equals("SUPER_ADMIN") || role.equals("ADMINISTRATOR")) {
                totalRequests = repository.count();
            } else if (role.equals("DEPARTMENT_MANAGER")) {
                totalRequests = departmentId != null ? repository.countByDepartmentId(departmentId) : 0;
            } else {
                totalRequests = repository.countByRequesterIdOrAssigneeId(currentUserId);
            }

            long totalInprogressBasedDepartment = departmentId != null ? 
                repository.countByStatusAndDepartmentId(RequestStatus.IN_PROGRESS, departmentId) : 0;

            long totalRequestByMe = repository.countByRequesterId(currentUserId);
            long totalAssignedToMe = repository.countByAssigneeId(currentUserId);

            long totalApprovedRequestByMe = repository.countByStatusAndRequesterId(RequestStatus.APPROVED, currentUserId);
            long totalApprovedAssignedToMe = repository.countByStatusAndAssigneeId(RequestStatus.APPROVED, currentUserId);

            long totalInprogressAssignedToMe = repository.countByStatusAndAssigneeId(RequestStatus.IN_PROGRESS, currentUserId);
            long totalInprogressRequestByMe = repository.countByStatusAndRequesterId(RequestStatus.IN_PROGRESS, currentUserId);

            long totalCompletedAssignedToMe = repository.countByStatusAndAssigneeId(RequestStatus.CLOSED, currentUserId);
            
            List<RequestStatus> rejectedStatuses = java.util.Arrays.asList(
                RequestStatus.REJECTED_BY_MANAGER, 
                RequestStatus.REJECTED_BY_ADMIN, 
                RequestStatus.REJECTED_BY_SUPER_ADMIN
            );
            long totalCompletedRequestToMe = repository.countByStatusInAndRequesterId(rejectedStatuses, currentUserId);

            long totalUserCompletedWaitingRequesterApprovalRequestByMe = repository.countByStatusAndRequesterId(RequestStatus.USER_COMPLETED_WAITING_REQUESTER_APPROVAL, currentUserId);
            long totalUserCompletedWaitingRequesterApprovalAssignedToMe = repository.countByStatusAndAssigneeId(RequestStatus.USER_COMPLETED_WAITING_REQUESTER_APPROVAL, currentUserId);

            stats.setTotalRequests(totalRequests);
            stats.setTotalInprogressBasedDepartment(totalInprogressBasedDepartment);
            stats.setTotalRequestByMe(totalRequestByMe);
            stats.setTotalAssignedToMe(totalAssignedToMe);
            stats.setTotalApprovedRequestByMe(totalApprovedRequestByMe);
            stats.setTotalApprovedAssignedToMe(totalApprovedAssignedToMe);
            stats.setTotalInprogressAssignedToMe(totalInprogressAssignedToMe);
            stats.setTotalInprogressRequestByMe(totalInprogressRequestByMe);
            stats.setTotalCompletedAssignedToMe(totalCompletedAssignedToMe);
            stats.setTotalCompletedRequestToMe(totalCompletedRequestToMe);
            stats.setTotalUserCompletedWaitingRequesterApprovalRequestByMe(totalUserCompletedWaitingRequesterApprovalRequestByMe);
            stats.setTotalUserCompletedWaitingRequesterApprovalAssignedToMe(totalUserCompletedWaitingRequesterApprovalAssignedToMe);

            return stats;
        } catch (Exception ex) {
            System.err.println("Get Total Tasks Failed: " + ex.getMessage());
            return stats;
        }
    }

    @Transactional(readOnly = true)
    public com.captain.requestservice.entity.RequestComment getCommentAttachment(Long commentId) {
        com.captain.requestservice.entity.RequestComment comment = requestCommentRepository.findById(commentId)
            .orElseThrow(() -> new RuntimeException("Comment not found"));

        // New path: file stored on server filesystem — attachmentData stays null
        if (comment.getAttachmentPath() != null && !comment.getAttachmentPath().isBlank()) {
            return comment; // Controller reads directly from disk via UrlResource
        }

        // Legacy path: file was stored as compressed blob in DB
        if (comment.getAttachmentData() != null) {
            comment.setAttachmentData(decompressBytes(comment.getAttachmentData()));
        }
        return comment;
    }

    private byte[] compressBytes(byte[] data) {
        java.util.zip.Deflater deflater = new java.util.zip.Deflater();
        deflater.setLevel(java.util.zip.Deflater.BEST_COMPRESSION);
        deflater.setInput(data);
        deflater.finish();
        java.io.ByteArrayOutputStream outputStream = new java.io.ByteArrayOutputStream(data.length);
        byte[] tmp = new byte[4 * 1024];
        while (!deflater.finished()) {
            int size = deflater.deflate(tmp);
            outputStream.write(tmp, 0, size);
        }
        try {
            outputStream.close();
        } catch (Exception e) {}
        return outputStream.toByteArray();
    }

    private byte[] decompressBytes(byte[] data) {
        java.util.zip.Inflater inflater = new java.util.zip.Inflater();
        inflater.setInput(data);
        java.io.ByteArrayOutputStream outputStream = new java.io.ByteArrayOutputStream(data.length);
        byte[] tmp = new byte[4 * 1024];
        try {
            while (!inflater.finished()) {
                int count = inflater.inflate(tmp);
                outputStream.write(tmp, 0, count);
            }
            outputStream.close();
        } catch (Exception e) {}
        return outputStream.toByteArray();
    }
}
