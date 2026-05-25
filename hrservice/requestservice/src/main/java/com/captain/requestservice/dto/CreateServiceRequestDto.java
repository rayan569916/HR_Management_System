package com.captain.requestservice.dto;

import com.captain.requestservice.enums.Priority;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CreateServiceRequestDto {
    private String title;
    private String description;
    private Long assignee;
    private java.util.List<Long> assignees;
    private Long department;
    private Priority priority;
    private java.time.LocalDate dueDate;
}
