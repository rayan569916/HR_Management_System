package com.captain.requestservice.repository;

import com.captain.requestservice.entity.ServiceRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.captain.requestservice.enums.RequestStatus;
import java.util.List;

@Repository
public interface ServiceRequestRepository extends JpaRepository<ServiceRequest, Long> {
    List<ServiceRequest> findByStatus(RequestStatus status);
    List<ServiceRequest> findByRequesterId(Long requesterId);
    List<ServiceRequest> findByAssigneeId(Long assigneeId);
    List<ServiceRequest> findByStatusAndRequesterDepartmentId(RequestStatus status, Long departmentId);
    List<ServiceRequest> findByDepartmentIdAndStatusIn(Long departmentId, List<RequestStatus> statuses);
    List<ServiceRequest> findByStatusIn(List<RequestStatus> statuses);
}
