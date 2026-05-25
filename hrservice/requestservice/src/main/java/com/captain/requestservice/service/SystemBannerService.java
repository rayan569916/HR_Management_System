package com.captain.requestservice.service;

import com.captain.requestservice.entity.SystemBanner;
import com.captain.requestservice.repository.SystemBannerRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class SystemBannerService {

    @Autowired
    private SystemBannerRepository bannerRepository;

    public List<SystemBanner> getActiveBanners() {
        return bannerRepository.findByIsActiveTrueOrderByCreatedAtDesc();
    }

    public List<SystemBanner> getAllBanners() {
        return bannerRepository.findAllByOrderByCreatedAtDesc();
    }

    @Transactional
    public SystemBanner createBanner(SystemBanner banner) {
        return bannerRepository.save(banner);
    }

    @Transactional
    public SystemBanner updateBanner(Long id, SystemBanner bannerDetails) {
        SystemBanner banner = bannerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Banner not found with id " + id));
        banner.setTitle(bannerDetails.getTitle());
        banner.setMessage(bannerDetails.getMessage());
        banner.setActive(bannerDetails.isActive());
        return bannerRepository.save(banner);
    }

    @Transactional
    public void deleteBanner(Long id) {
        SystemBanner banner = bannerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Banner not found with id " + id));
        bannerRepository.delete(banner);
    }
}
