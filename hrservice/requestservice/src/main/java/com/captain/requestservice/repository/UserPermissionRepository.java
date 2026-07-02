package com.captain.requestservice.repository;

import com.captain.requestservice.entity.Permission;
import com.captain.requestservice.entity.User;
import com.captain.requestservice.entity.UserPermission;
import com.captain.requestservice.enums.PayrollPermissionCode;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserPermissionRepository extends JpaRepository<UserPermission, Long> {
    boolean existsByUserIdAndPermissionCode(Long userId, PayrollPermissionCode code);
    Optional<UserPermission> findByUserAndPermission(User user, Permission permission);
    List<UserPermission> findByUserId(Long userId);
    List<UserPermission> findByPermissionCode(PayrollPermissionCode code);

    @Query("select up from UserPermission up join fetch up.user u join fetch up.permission p where lower(u.email) like lower(concat('%', :search, '%')) or lower(u.name) like lower(concat('%', :search, '%')) or lower(u.fullName) like lower(concat('%', :search, '%'))")
    List<UserPermission> searchAssignments(@Param("search") String search);
}
