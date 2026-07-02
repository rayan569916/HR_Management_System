package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.AgreementAudit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AgreementAuditRepository extends JpaRepository<AgreementAudit, Long> {
    List<AgreementAudit> findByAgreementIdOrderByActionDateDesc(Long agreementId);
}
