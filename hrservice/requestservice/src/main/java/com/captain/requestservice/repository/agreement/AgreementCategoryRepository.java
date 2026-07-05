package com.captain.requestservice.repository.agreement;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

import com.captain.requestservice.entity.agreement.AgreementCategory;

@Repository
public interface AgreementCategoryRepository extends JpaRepository<AgreementCategory, Long> {
    List<AgreementCategory> findByActiveTrueOrderByDisplayOrderAscNameAsc();
}
