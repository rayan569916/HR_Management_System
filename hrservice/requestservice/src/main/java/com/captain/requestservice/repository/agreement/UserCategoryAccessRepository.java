package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.UserCategoryAccess;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserCategoryAccessRepository extends JpaRepository<UserCategoryAccess, Long> {

    List<UserCategoryAccess> findByUserId(Long userId);

    List<UserCategoryAccess> findByCategoryId(Long categoryId);

    Optional<UserCategoryAccess> findByUserIdAndCategoryId(Long userId, Long categoryId);

    boolean existsByUserIdAndCategoryId(Long userId, Long categoryId);

    void deleteByUserIdAndCategoryId(Long userId, Long categoryId);

    /** Return all category IDs that the given user has access to. */
    @Query("SELECT uca.category.id FROM UserCategoryAccess uca WHERE uca.user.id = :userId")
    List<Long> findCategoryIdsByUserId(@Param("userId") Long userId);

    /** All access rows with user + category eagerly loaded (for admin listing). */
    @Query("SELECT uca FROM UserCategoryAccess uca JOIN FETCH uca.user JOIN FETCH uca.category")
    List<UserCategoryAccess> findAllWithDetails();

    /** All access rows for a specific category with user eagerly loaded. */
    @Query("SELECT uca FROM UserCategoryAccess uca JOIN FETCH uca.user WHERE uca.category.id = :categoryId")
    List<UserCategoryAccess> findByCategoryIdWithUser(@Param("categoryId") Long categoryId);
}
