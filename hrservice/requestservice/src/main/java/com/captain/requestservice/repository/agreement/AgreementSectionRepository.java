package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.AgreementSection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AgreementSectionRepository extends JpaRepository<AgreementSection, Long> {
    Optional<AgreementSection> findByName(String name);
}
