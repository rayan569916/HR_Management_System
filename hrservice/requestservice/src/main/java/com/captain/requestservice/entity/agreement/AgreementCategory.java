package com.captain.requestservice.entity.agreement;
import lombok.Data;
import jakarta.persistence.*;

@Entity
@Table(name = "agreement_categories")
@Data
public class AgreementCategory {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    private String name;
    
    private String code;
    
    private String description;
    
    private Integer displayOrder;
    
    private Boolean active;  
}
