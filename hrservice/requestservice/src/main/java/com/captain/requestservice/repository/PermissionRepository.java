package com.captain.requestservice.repository;

import com.captain.requestservice.entity.Permission;
import com.captain.requestservice.enums.PayrollPermissionCode;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface PermissionRepository extends JpaRepository<Permission, Long> {
    Optional<Permission> findByCode(PayrollPermissionCode code);
}
