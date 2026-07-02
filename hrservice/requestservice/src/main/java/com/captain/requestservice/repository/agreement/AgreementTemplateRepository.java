package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.AgreementTemplate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface AgreementTemplateRepository extends JpaRepository<AgreementTemplate, Long> {
}
