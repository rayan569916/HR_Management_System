package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.AgreementSection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface AgreementSectionRepository extends JpaRepository<AgreementSection, Long> {
    Optional<AgreementSection> findByName(String name);

    List<AgreementSection> findByTemplateId(Long templateId);

    /** Find all sections scoped to a specific template */
    List<AgreementSection> findByTemplateIdOrderByDisplayOrderAsc(Long templateId);

    /** Delete all sections belonging to a template (used during template hard-delete) */
    void deleteByTemplateId(Long templateId);
}
