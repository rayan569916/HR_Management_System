package com.captain.requestservice.controller;

import com.captain.requestservice.dto.DailyReportRequestDto;
import com.captain.requestservice.dto.DailyReportResponseDto;
import com.captain.requestservice.service.DailyReportService;
import com.captain.requestservice.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/reports")
@RequiredArgsConstructor
public class DailyReportController {

    private final DailyReportService dailyReportService;
    private final UserService userService;

    @PostMapping
    public ResponseEntity<DailyReportResponseDto> submitReport(@RequestBody DailyReportRequestDto dto) {
        return ResponseEntity.ok(dailyReportService.submitReport(getCurrentUserId(), dto));
    }

    @GetMapping("/my-reports")
    public ResponseEntity<Page<DailyReportResponseDto>> getMyReports(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String date) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "reportDate"));
        return ResponseEntity.ok(dailyReportService.getMyReports(getCurrentUserId(), date, pageable));
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<Page<DailyReportResponseDto>> getUserReports(
            @PathVariable Long userId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String date) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "reportDate"));
        return ResponseEntity.ok(dailyReportService.getUserReports(userId, date, pageable));
    }

    @GetMapping("/all")
    public ResponseEntity<Page<DailyReportResponseDto>> getAllReports(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String date) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "reportDate"));
        return ResponseEntity.ok(dailyReportService.getAllReports(date, pageable));
    }

    @GetMapping("/check-today")
    public ResponseEntity<Map<String, Boolean>> checkToday() {
        boolean submitted = dailyReportService.hasSubmittedToday(getCurrentUserId());
        return ResponseEntity.ok(Map.of("submitted", submitted));
    }

    @PutMapping("/{id}")
    public ResponseEntity<DailyReportResponseDto> updateReport(
            @PathVariable Long id,
            @RequestBody DailyReportRequestDto dto) {
        return ResponseEntity.ok(
                dailyReportService.updateReport(getCurrentUserId(), id, dto));
    }

    private Long getCurrentUserId() {
        Object details = SecurityContextHolder.getContext().getAuthentication().getDetails();
        if (details instanceof Map) {
            Long userId = (Long) ((Map<?, ?>) details).get("userId");
            if (userId != null)
                return userId;
        }

        String username = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return userService.findByName(username).getId();
    }
}
