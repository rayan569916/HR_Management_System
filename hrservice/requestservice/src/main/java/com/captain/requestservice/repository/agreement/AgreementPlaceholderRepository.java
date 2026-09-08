package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.AgreementPlaceholder;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface AgreementPlaceholderRepository extends JpaRepository<AgreementPlaceholder, Long> {

    /** Find all placeholders for a specific template */
    List<AgreementPlaceholder> findByTemplateId(Long templateId);

    /** Find active placeholders for a specific template */
    List<AgreementPlaceholder> findByTemplateIdAndActiveTrue(Long templateId);

    /** Find by name within a template (for deduplication during DOCX parse) */
    Optional<AgreementPlaceholder> findByNameAndTemplateId(String name, Long templateId);

    /** Find by section */
    List<AgreementPlaceholder> findBySectionsId(Long sectionId);

    void deleteByTemplateId(Long templateId);
}
