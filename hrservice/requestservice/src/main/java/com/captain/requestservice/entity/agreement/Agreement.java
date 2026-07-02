package com.captain.requestservice.entity.agreement;

import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;
import java.time.LocalDateTime;

@Entity
@Table(name = "agreements")
@Data
public class Agreement {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "template_version_id", nullable = false)
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private AgreementTemplateVersion templateVersion;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workflow_id")
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private AgreementWorkflow workflow;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "current_stage_id")
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private AgreementWorkflowStage currentStage;

    @Column(nullable = false)
    private String status; // DRAFT, IN_PROGRESS, COMPLETED, REJECTED, ARCHIVED

    @Column(name = "generated_docx_path")
    private String generatedDocxPath;
    
    @Column(name = "generated_pdf_path")
    private String generatedPdfPath;

    @Column(name = "created_by")
    private Long createdBy;

    @Column(name = "created_date")
    private LocalDateTime createdDate = LocalDateTime.now();

    @Column(name = "completed_date")
    private LocalDateTime completedDate;
}
