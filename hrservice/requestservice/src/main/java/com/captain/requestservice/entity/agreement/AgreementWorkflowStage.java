package com.captain.requestservice.entity.agreement;

import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;
import com.fasterxml.jackson.annotation.JsonIgnore;

@Entity
@Table(name = "agreement_workflow_stages")
@Data
public class AgreementWorkflowStage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workflow_id", nullable = false)
    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private AgreementWorkflow workflow;

    @Column(nullable = false)
    private String name;

    @Column(name = "stage_order", nullable = false)
    private Integer stageOrder;

    @Column(name = "permission_required")
    private String permissionRequired;

    @Column(name = "can_return")
    private boolean canReturn = false;

    @Column(name = "can_approve")
    private boolean canApprove = true;

    @Column(name = "can_reject")
    private boolean canReject = true;
}
