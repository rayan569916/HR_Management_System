package com.captain.authservice.repository;

import com.captain.authservice.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface UserRepository extends JpaRepository<User, Long>, JpaSpecificationExecutor<User> {
    Optional<User> findByEmail(String email);

    @Query("select u from User u where u.email = :email and (u.deleted = false or u.deleted is null)")
    Optional<User> findActiveByEmail(@Param("email") String email);

    @Query("select count(u) from User u where u.email = :email and (u.deleted = false or u.deleted is null)")
    long countActiveByEmail(@Param("email") String email);

    @Query("select u from User u where u.deleted = false or u.deleted is null")
    List<User> findActiveUsers();

    @Query("select u from User u where u.deleted = true")
    List<User> findDeletedUsers();

    @Query("select u from User u where u.name = :name and (u.deleted = false or u.deleted is null)")
    Optional<User> findActiveByName(@Param("name") String name);

    @Query("select count(u) from User u where u.name = :name and (u.deleted = false or u.deleted is null)")
    long countActiveByName(@Param("name") String name);
}
