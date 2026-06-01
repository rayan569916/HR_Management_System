package com.captain.requestservice.repository;

import com.captain.requestservice.entity.ServiceRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import com.captain.requestservice.enums.RequestStatus;
import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface ServiceRequestRepository extends JpaRepository<ServiceRequest, Long>, JpaSpecificationExecutor<ServiceRequest> {
    List<ServiceRequest> findByStatus(RequestStatus status);
    List<ServiceRequest> findByRequesterId(Long requesterId);
    List<ServiceRequest> findByAssigneeId(Long assigneeId);
    List<ServiceRequest> findByDepartmentId(Long departmentId);
    List<ServiceRequest> findByStatusAndRequesterDepartmentId(RequestStatus status, Long departmentId);
    List<ServiceRequest> findByDepartmentIdAndStatusIn(Long departmentId, List<RequestStatus> statuses);
    List<ServiceRequest> findByStatusIn(List<RequestStatus> statuses);
    List<ServiceRequest> findByAssigneeIdAndStatusIn(Long assigneeId, List<RequestStatus> statuses);

    // Stats queries
    long countByStatus(RequestStatus status);
    long countByStatusAndRequesterDepartmentId(RequestStatus status, Long departmentId);
    long countByDepartmentIdAndStatusIn(Long departmentId, List<RequestStatus> statuses);
    long countByStatusIn(List<RequestStatus> statuses);

    @Query("SELECT COUNT(r) FROM ServiceRequest r WHERE r.department.id = :deptId AND r.status IN :statuses")
    long countByDepartmentIdAndStatusInAndUpdatedAtBetween(@Param("deptId") Long deptId, @Param("statuses") List<RequestStatus> statuses);

    @Query("SELECT COUNT(r) FROM ServiceRequest r WHERE r.status IN :statuses")
    long countByStatusInAndUpdatedAtBetween(@Param("statuses") List<RequestStatus> statuses);

    @Query("SELECT r FROM ServiceRequest r WHERE r.requester.id = :userId OR r.assignee.id = :userId")
    List<ServiceRequest> findByRequesterIdOrAssigneeId(@Param("userId") Long userId);
}
