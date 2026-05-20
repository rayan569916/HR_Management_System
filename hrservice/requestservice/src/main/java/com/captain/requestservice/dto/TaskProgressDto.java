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
public class TaskProgressDto {
    private Long id;
    private String updatedBy;
    private String progressNote;
    private LocalDateTime createdAt;
}
