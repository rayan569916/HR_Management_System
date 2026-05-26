package com.captain.requestservice.controller;

import com.captain.requestservice.entity.SystemBanner;
import com.captain.requestservice.service.SystemBannerService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/requests/banners")
public class SystemBannerController {

    @Autowired
    private SystemBannerService bannerService;

    /**
     * Active banners for a specific user.
     * The frontend passes ?userId=<id> so the backend can filter
     * INDIVIDUAL-audience banners to only those that include this user.
     */
    @GetMapping("/active")
    public ResponseEntity<List<SystemBanner>> getActiveBanners(
            @RequestParam(required = false) String userEmail) {
        return ResponseEntity.ok(bannerService.getActiveBannersForUser(userEmail));
    }

    // Admin-only: all banners (configured in SecurityConfig)
    @GetMapping
    public ResponseEntity<List<SystemBanner>> getAllBanners() {
        return ResponseEntity.ok(bannerService.getAllBanners());
    }

    @PostMapping
    public ResponseEntity<SystemBanner> createBanner(@RequestBody SystemBanner banner) {
        return ResponseEntity.ok(bannerService.createBanner(banner));
    }

    @PutMapping("/{id}")
    public ResponseEntity<SystemBanner> updateBanner(
            @PathVariable Long id,
            @RequestBody SystemBanner banner) {
        return ResponseEntity.ok(bannerService.updateBanner(id, banner));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteBanner(@PathVariable Long id) {
        bannerService.deleteBanner(id);
        return ResponseEntity.ok().build();
    }
}
