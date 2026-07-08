package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.AgreementTemplate;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface AgreementTemplateRepository extends JpaRepository<AgreementTemplate, Long> {
    // JPQL uses entity class name (AgreementTemplate), not table name (agreement_templates)
    @Query("SELECT a.id FROM AgreementTemplate a WHERE a.category IN :categoryNames")
    List<Long> findByAgreementCategoryIn(@Param("categoryNames") List<String> categoryNames);
}
