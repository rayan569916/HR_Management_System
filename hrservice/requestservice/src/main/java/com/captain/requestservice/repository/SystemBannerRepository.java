package com.captain.requestservice.repository;

import com.captain.requestservice.entity.SystemBanner;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SystemBannerRepository extends JpaRepository<SystemBanner, Long> {
    List<SystemBanner> findByIsActiveTrueOrderByCreatedAtDesc();
    List<SystemBanner> findAllByOrderByCreatedAtDesc();
}
