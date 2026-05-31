package com.captain.requestservice.dto;

import lombok.Data;

@Data
public class DailyReportRequestDto {
    private String justification;
    private String tasksDoneToday;
    private String planForTomorrow;
    private String helpNeeded;
}
