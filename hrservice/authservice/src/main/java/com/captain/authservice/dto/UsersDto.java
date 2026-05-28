package com.captain.authservice.dto;

import lombok.Data;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Data
public class UsersDto {
    private Integer id;
    private String email;
    private String password;
    private String fullName;
    private String role;
    private Long departmentId;
    private byte[] profilePicture;
    private String positionDescription;
    private boolean deleted;
    private String primaryNumber;
    private String secondaryNumber;
    private String qrCodeData;
    
}
