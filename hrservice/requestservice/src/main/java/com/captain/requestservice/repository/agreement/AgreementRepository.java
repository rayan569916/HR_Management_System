package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.Agreement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AgreementRepository extends JpaRepository<Agreement, Long> {
    boolean existsByTemplateVersion_Template_Id(Long templateId);
    List<Agreement> findByCreatedByOrderByIdDesc(Long createdBy);
    List<Agreement> findAllByOrderByIdDesc();
}
