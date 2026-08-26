package com.captain.requestservice.dto.careers;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CareerFolderDto {
    private Long id;
    private String name;
    private Integer minimumCount;
    private Integer priorityOrder;
    private Boolean isBin;
    private Boolean isUnassigned;
    private Long applicantCount;
}



