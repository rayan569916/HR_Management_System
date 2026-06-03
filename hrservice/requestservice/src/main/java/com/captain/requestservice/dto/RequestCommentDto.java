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
public class RequestCommentDto {
    private Long id;
    private String userName;
    private String comment;
    private LocalDateTime createdAt;
    private String attachmentFileName;
    private String attachmentUrl;
}
