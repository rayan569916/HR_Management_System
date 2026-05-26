package com.captain.requestservice.repository;

import com.captain.requestservice.entity.SystemBanner;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SystemBannerRepository extends JpaRepository<SystemBanner, Long> {

    List<SystemBanner> findAllByOrderByCreatedAtDesc();

    /**
     * Returns active banners that are either:
     *  - targeted to ALL users, OR
     *  - targeted to INDIVIDUAL and include this userId in their targetUserIds list
     */
    @Query("""
        SELECT DISTINCT b FROM SystemBanner b
        LEFT JOIN b.targetUserIds uid
        WHERE b.isActive = true
          AND (
            b.targetAudience = com.captain.requestservice.entity.SystemBanner$TargetAudience.ALL
            OR (b.targetAudience = com.captain.requestservice.entity.SystemBanner$TargetAudience.INDIVIDUAL AND uid = :userId)
          )
        ORDER BY b.createdAt DESC
        """)
    List<SystemBanner> findActiveBannersForUser(@Param("userId") Long userId);

    /** Fallback: only ALL-audience active banners (when userId is unknown) */
    List<SystemBanner> findByIsActiveTrueAndTargetAudienceOrderByCreatedAtDesc(
            SystemBanner.TargetAudience targetAudience);

    /** Legacy fallback: all active banners regardless of audience */
    List<SystemBanner> findByIsActiveTrueOrderByCreatedAtDesc();
}
