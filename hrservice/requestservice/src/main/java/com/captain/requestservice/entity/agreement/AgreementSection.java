package com.captain.requestservice.entity.agreement;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(
    name = "agreement_sections",
    uniqueConstraints = {
        @UniqueConstraint(name = "uq_section_name_template", columnNames = {"name", "template_id"})
    }
)
@Data
public class AgreementSection {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    /** The template this section belongs to. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "template_id")
    @lombok.ToString.Exclude
    @lombok.EqualsAndHashCode.Exclude
    private AgreementTemplate template;

    @Column(name = "display_order")
    private Integer displayOrder;

    @Column(name = "permission_required")
    private String permissionRequired;

    private boolean visible = true;

    private boolean editable = true;
}
