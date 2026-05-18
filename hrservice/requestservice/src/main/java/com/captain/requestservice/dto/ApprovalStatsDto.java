package com.captain.requestservice.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ApprovalStatsDto {
    private long pendingCount;
    private long approvedToday;
    private long totalReviewed;
}
