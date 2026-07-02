package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.AgreementSectionData;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AgreementSectionDataRepository extends JpaRepository<AgreementSectionData, Long> {
    List<AgreementSectionData> findByAgreementId(Long agreementId);
}
