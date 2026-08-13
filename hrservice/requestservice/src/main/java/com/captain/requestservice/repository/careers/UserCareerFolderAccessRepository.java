package com.captain.requestservice.repository.careers;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.captain.requestservice.entity.careers.UserCareerFolderAccess;

@Repository
public interface UserCareerFolderAccessRepository
        extends JpaRepository<UserCareerFolderAccess, Long> {
    List<UserCareerFolderAccess> findByUserId(Long userId);
    List<UserCareerFolderAccess> findByFolderId(Long folderId);
    void deleteByUserIdAndFolderId(Long userId, Long folderId);
    void deleteByFolderId(Long folderId);
    boolean existsByUserIdAndFolderId(Long userId, Long folderId);
    // Returns all users assigned to a given folder
    @Query("select ufa from UserCareerFolderAccess ufa where ufa.folderId = :folderId")
    List<UserCareerFolderAccess> findAssignmentsByFolder(@Param("folderId") Long folderId);
}