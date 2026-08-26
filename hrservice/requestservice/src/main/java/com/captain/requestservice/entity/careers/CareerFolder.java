package com.captain.requestservice.entity.careers;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "career_folders")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CareerFolder {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    private Integer minimumCount;

    private Integer priorityOrder;

    @Column(nullable = false)
    @Builder.Default
    private Boolean isBin = false;

    @Column(nullable = false)
    @Builder.Default
    private Boolean isUnassigned = false;
}
