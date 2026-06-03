package com.captain.requestservice.service;

import com.captain.requestservice.entity.SystemBanner;
import com.captain.requestservice.repository.SystemBannerRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.captain.requestservice.repository.UserRepository;

import java.util.List;

@Service
public class SystemBannerService {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SystemBannerRepository bannerRepository;

    @Autowired
    private WebPushService webPushService;

    /**
     * Returns banners visible to a specific user:
     * - ALL-audience banners that are active, PLUS
     * - INDIVIDUAL banners that include this userId.
     * If userId is null/unknown, ONLY returns ALL-audience active banners
     * (never leaks INDIVIDUAL banners to unidentified callers).
     */
    @Transactional(readOnly = true)
    public List<SystemBanner> getActiveBannersForUser(String userEmail) {
        if (userEmail != null && !userEmail.isEmpty()) {
            Long userId = userRepository.findByEmail(userEmail)
                    .orElseThrow(() -> new RuntimeException("User not found"))
                    .getId();
            return bannerRepository.findActiveBannersForUser(userId);
        }
        // No userId — only return globally-targeted active banners
        return bannerRepository.findByIsActiveTrueAndTargetAudienceOrderByCreatedAtDesc(
                SystemBanner.TargetAudience.ALL);
    }

    @Transactional(readOnly = true)
    public List<SystemBanner> getAllBanners() {
        return bannerRepository.findAllByOrderByCreatedAtDesc();
    }

    @Transactional
    public SystemBanner createBanner(SystemBanner banner) {
        // Default audience to ALL if not provided
        if (banner.getTargetAudience() == null) {
            banner.setTargetAudience(SystemBanner.TargetAudience.ALL);
        }
        // Clear user list if audience is ALL
        if (banner.getTargetAudience() == SystemBanner.TargetAudience.ALL) {
            banner.getTargetUserIds().clear();
        }
        for (Long userId : banner.getTargetUserIds()) {
            webPushService.sendPush(userId, banner.getTitle(), banner.getMessage(), "/dashboard/requests/home");
        }

        return bannerRepository.save(banner);
    }

    @Transactional
    public SystemBanner updateBanner(Long id, SystemBanner bannerDetails) {
        SystemBanner banner = bannerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Banner not found with id " + id));

        banner.setTitle(bannerDetails.getTitle());
        banner.setMessage(bannerDetails.getMessage());
        banner.setActive(bannerDetails.isActive());

        // Update audience targeting
        SystemBanner.TargetAudience audience = bannerDetails.getTargetAudience() != null
                ? bannerDetails.getTargetAudience()
                : SystemBanner.TargetAudience.ALL;
        banner.setTargetAudience(audience);

        banner.getTargetUserIds().clear();
        if (audience == SystemBanner.TargetAudience.INDIVIDUAL && bannerDetails.getTargetUserIds() != null) {
            banner.getTargetUserIds().addAll(bannerDetails.getTargetUserIds());
        }
        for (Long userId : banner.getTargetUserIds()) {
            webPushService.sendPush(userId, banner.getTitle(), banner.getMessage(), "/dashboard/requests/home");
        }

        return bannerRepository.save(banner);
    }

    @Transactional
    public void deleteBanner(Long id) {
        SystemBanner banner = bannerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Banner not found with id " + id));
        bannerRepository.delete(banner);
    }
}
