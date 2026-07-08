package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.AgreementSection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface AgreementSectionRepository extends JpaRepository<AgreementSection, Long> {
    Optional<AgreementSection> findByName(String name);

    @Query("SELECT DISTINCT s FROM AgreementPlaceholder p JOIN p.sections s WHERE p.template.id = :templateId ORDER BY s.displayOrder ASC")
    List<AgreementSection> findByTemplateId(@Param("templateId") Long templateId);
}
