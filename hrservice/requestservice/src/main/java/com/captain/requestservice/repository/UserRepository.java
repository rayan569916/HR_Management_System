package com.captain.requestservice.repository;

import com.captain.requestservice.entity.User;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    java.util.Optional<User> findByEmail(String email);
    java.util.Optional<User> findByName(String name);
    java.util.List<User> findByRole(com.captain.requestservice.enums.Role role);
    java.util.List<User> findByRoleAndDepartmentId(com.captain.requestservice.enums.Role role, Long departmentId);
    
    @Query("select u from User u where u.deleted = false or u.deleted is null")
    List<User> findActiveUsers();

    @Query("select u from User u where u.deleted = true")
    List<User> findDeletedUsers();

    List<User> findByIdIn(Collection<Long> ids);
}
