package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.AgreementFieldValue;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AgreementFieldValueRepository extends JpaRepository<AgreementFieldValue, Long> {
    List<AgreementFieldValue> findByAgreementId(Long agreementId);
}
