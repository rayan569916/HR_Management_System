package com.captain.requestservice.entity.careers;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name="career_positions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CareerPositions {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long positionId;
    @Column(nullable = false,length = 60)
    private String positionName;
    @Column(nullable = false)
    private String status;
    @Column(nullable = false,length = 100)
    private String positionType;
    
}
