package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.AgreementWorkflow;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface AgreementWorkflowRepository extends JpaRepository<AgreementWorkflow, Long> {
}
