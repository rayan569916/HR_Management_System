package com.captain.requestservice.entity.agreement;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(name = "agreement_sections")
@Data
public class AgreementSection {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String name;
    
    @Column(name = "display_order")
    private Integer displayOrder;
    
    @Column(name = "permission_required")
    private String permissionRequired;
    
    private boolean visible = true;
    
    private boolean editable = true;
}
