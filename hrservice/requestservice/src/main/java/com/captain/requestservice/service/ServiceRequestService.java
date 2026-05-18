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

        return repository.save(request);
    }

    public List<ServiceRequest>     getPendingApprovals(String role) {
        if ("department".equals(role) || "DEPARTMENT_MANAGER".equals(role)) {
            return repository.findByStatus(RequestStatus.PENDING_DEPARTMENT_APPROVAL);
        } else if ("admin".equals(role) || "ADMINISTRATOR".equals(role)) {
            return repository.findByStatus(RequestStatus.PENDING_ADMIN_APPROVAL);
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
            request.setStatus(RequestStatus.APPROVED);
        }
        // TODO: Save remarks if we add a field for it
        repository.save(request);
    }

    public void rejectRequest(Long id, String remarks) {
        ServiceRequest request = repository.findById(id).orElseThrow();
        if (request.getStatus() == RequestStatus.PENDING_DEPARTMENT_APPROVAL) {
            request.setStatus(RequestStatus.REJECTED_BY_MANAGER);
        } else if (request.getStatus() == RequestStatus.PENDING_ADMIN_APPROVAL) {
            request.setStatus(RequestStatus.REJECTED_BY_ADMIN);
        }
        repository.save(request);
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
