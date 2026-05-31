package com.captain.requestservice.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
public class DailyReportResponseDto {
    private Long id;
    private Long userId;
    private String userName;
    private LocalDate reportDate;
    private String justification;
    private String tasksDoneToday;
    private String planForTomorrow;
    private String helpNeeded;
    private String activeRequestsSnapshot; // JSON string
    private LocalDateTime createdAt;
}
