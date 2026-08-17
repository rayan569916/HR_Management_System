package com.captain.requestservice.service;

import com.captain.requestservice.dto.DailyReportRequestDto;
import com.captain.requestservice.dto.DailyReportResponseDto;
import com.captain.requestservice.entity.DailyReport;
import com.captain.requestservice.entity.ServiceRequest;
import com.captain.requestservice.entity.User;
import com.captain.requestservice.enums.RequestStatus;
import com.captain.requestservice.repository.DailyReportRepository;
import com.captain.requestservice.repository.ServiceRequestRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DailyReportService {

    private final DailyReportRepository dailyReportRepository;
    private final ServiceRequestRepository serviceRequestRepository;
    private final UserService userService;
    private final ObjectMapper objectMapper;

    @Transactional
    public DailyReportResponseDto submitReport(Long userId, DailyReportRequestDto dto) {
        User user = userService.findById(userId);
        LocalDate today = LocalDate.now();

        Optional<DailyReport> existingReport = dailyReportRepository.findByUserAndReportDate(user, today);
        if (existingReport.isPresent()) {
            throw new RuntimeException("You have already submitted a daily report for today.");
        }

        // Fetch active requests (IN_PROGRESS, APPROVED) for the user
        List<ServiceRequest> activeRequests = serviceRequestRepository.findByAssigneeIdAndStatusIn(
                userId, List.of(RequestStatus.IN_PROGRESS, RequestStatus.APPROVED));

        // Create a snapshot
        List<Map<String, Object>> snapshotData = activeRequests.stream().map(req -> {
            Map<String, Object> map = new HashMap<>();
            map.put("id", req.getId());
            map.put("title", req.getTitle());
            map.put("status", req.getStatus().name());
            return map;
        }).collect(Collectors.toList());

        String snapshotJson = "[]";
        try {
            snapshotJson = objectMapper.writeValueAsString(snapshotData);
        } catch (JsonProcessingException e) {
            e.printStackTrace(); // or log error
        }

        DailyReport report = DailyReport.builder()
                .user(user)
                .reportDate(today)
                .justification(dto.getJustification())
                .tasksDoneToday(dto.getTasksDoneToday())
                .planForTomorrow(dto.getPlanForTomorrow())
                .helpNeeded(dto.getHelpNeeded())
                .activeRequestsSnapshot(snapshotJson)
                .build();

        report = dailyReportRepository.save(report);
        return mapToDto(report);
    }

    @Transactional
    public DailyReportResponseDto updateReport(Long userId, Long reportId, DailyReportRequestDto dto) {
        // 1. Load the report
        DailyReport report = dailyReportRepository.findById(reportId)
                .orElseThrow(() -> new RuntimeException("Report not found"));

        // 2. Ownership check — only the author can edit
        if (!report.getUser().getId().equals(userId)) {
            throw new RuntimeException("You are not allowed to edit this report");
        }

        // 3. Date check — only today's report is editable
        if (!report.getReportDate().equals(LocalDate.now())) {
            throw new RuntimeException("Only today's report can be edited");
        }

        // 4. Apply updates
        report.setTasksDoneToday(dto.getTasksDoneToday());
        report.setJustification(dto.getJustification());
        report.setPlanForTomorrow(dto.getPlanForTomorrow());
        report.setHelpNeeded(dto.getHelpNeeded());

        return mapToDto(dailyReportRepository.save(report));
    }

    public Page<DailyReportResponseDto> getMyReports(Long userId, String date, Pageable pageable) {
        User user = userService.findById(userId);
        if (date != null && !date.trim().isEmpty()) {
            LocalDate parsedDate = LocalDate.parse(date);
            return dailyReportRepository.findByUserAndReportDateBetween(user, parsedDate, parsedDate, pageable)
                    .map(this::mapToDto);
        }
        return dailyReportRepository.findByUserOrderByReportDateDesc(user, pageable)
                .map(this::mapToDto);
    }

    public Page<DailyReportResponseDto> getUserReports(Long userId, String date, Pageable pageable) {
        User user = userService.findById(userId);
        if (date != null && !date.trim().isEmpty()) {
            LocalDate parsedDate = LocalDate.parse(date);
            return dailyReportRepository.findByUserAndReportDateBetween(user, parsedDate, parsedDate, pageable)
                    .map(this::mapToDto);
        }
        return dailyReportRepository.findByUserOrderByReportDateDesc(user, pageable)
                .map(this::mapToDto);
    }

    @Transactional
    public Page<DailyReportResponseDto> getAllReports(String date, Pageable pageable) {
        if (date != null && !date.trim().isEmpty()) {
            LocalDate parsedDate = LocalDate.parse(date);
            return dailyReportRepository.findByReportDateBetween(parsedDate, parsedDate, pageable)
                    .map(this::mapToDto);
        }
        return dailyReportRepository.findAllByOrderByReportDateDesc(pageable)
                .map(this::mapToDto);
    }

    public boolean hasSubmittedToday(Long userId) {
        User user = userService.findById(userId);
        return dailyReportRepository.findByUserAndReportDate(user, LocalDate.now()).isPresent();
    }

    private DailyReportResponseDto mapToDto(DailyReport report) {
        return DailyReportResponseDto.builder()
                .id(report.getId())
                .userId(report.getUser().getId())
                .userName(report.getUser().getName())
                .reportDate(report.getReportDate())
                .justification(report.getJustification())
                .tasksDoneToday(report.getTasksDoneToday())
                .planForTomorrow(report.getPlanForTomorrow())
                .helpNeeded(report.getHelpNeeded())
                .activeRequestsSnapshot(report.getActiveRequestsSnapshot())
                .createdAt(report.getCreatedAt())
                .build();
    }
}
