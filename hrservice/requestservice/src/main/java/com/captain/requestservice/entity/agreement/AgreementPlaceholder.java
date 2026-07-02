package com.captain.requestservice.entity.agreement;

import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;

@Entity
@Table(
    name = "agreement_placeholders",
    uniqueConstraints = {
        // name must be unique per template (templateId can be null for global/legacy ones)
        @UniqueConstraint(name = "uq_placeholder_name_template", columnNames = {"name", "template_id"})
    }
)
@Data
public class AgreementPlaceholder {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(name = "display_name")
    private String displayName;

    @Column(columnDefinition = "TEXT")
    private String description;

    /** The template this placeholder belongs to. Null = legacy/global (not used for new uploads). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "template_id")
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private AgreementTemplate template;

    @ManyToMany
    @JoinTable(
        name = "agreement_placeholder_sections",
        joinColumns = @JoinColumn(name = "placeholder_id"),
        inverseJoinColumns = @JoinColumn(name = "section_id")
    )
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private java.util.Set<AgreementSection> sections = new java.util.HashSet<>();

    /** e.g. TEXT, NUMBER, DATE, EMAIL, BOOLEAN, LOOKUP, CURRENCY, IMAGE, SIGNATURE */
    @Column(name = "data_type")
    private String dataType = "TEXT";

    /**
     * Controls how the input renders on the fill screen.
     * Values: TEXT | NUMBER | DATE | EMAIL | BOOLEAN | LOOKUP | CURRENCY | FILE_UPLOAD | SIGNATURE_PAD
     * Default TEXT (free-type).
     */
    @Column(name = "input_type")
    private String inputType = "TEXT";

    /**
     * When inputType=LOOKUP, this is the code of the AgreementLookupGroup to source values from.
     * e.g. "IQAMA_CATEGORY", "NATIONALITY", "RELIGION"
     */
    @Column(name = "lookup_group_code")
    private String lookupGroupCode;

    private boolean required = false;

    @Column(name = "validation_rules", columnDefinition = "TEXT")
    private String validationRules;

    @Column(name = "permission_required")
    private String permissionRequired;

    @Column(name = "display_order")
    private Integer displayOrder;

    private boolean active = true;
}
