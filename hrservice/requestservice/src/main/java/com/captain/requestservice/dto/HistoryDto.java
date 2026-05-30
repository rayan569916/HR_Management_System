package com.captain.requestservice.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class HistoryDto {
    private Long id;
    private String title;
    private String description;
    private String assignee;
    private String requesterName;
    private Long requesterId;
    private Long assigneeId;
    private String department;
    private String priority;
    private LocalDateTime dueDate;
    private String status;
    private LocalDateTime createdAt;
    private java.util.List<RequestCommentDto> requestComments;
    private java.util.List<TaskProgressDto> taskProgress;
    private boolean rejectable;
}
