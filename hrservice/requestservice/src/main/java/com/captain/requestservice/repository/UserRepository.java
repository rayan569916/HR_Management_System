package com.captain.requestservice.repository;

import com.captain.requestservice.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    java.util.Optional<User> findByEmail(String email);
    java.util.List<User> findByRole(com.captain.requestservice.enums.Role role);
    java.util.List<User> findByRoleAndDepartmentId(com.captain.requestservice.enums.Role role, Long departmentId);
}
