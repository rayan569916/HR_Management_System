package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.AgreementTemplateVersion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface AgreementTemplateVersionRepository extends JpaRepository<AgreementTemplateVersion, Long> {
    List<AgreementTemplateVersion> findByTemplateId(Long templateId);

    void deleteByTemplateId(Long templateId);
}
