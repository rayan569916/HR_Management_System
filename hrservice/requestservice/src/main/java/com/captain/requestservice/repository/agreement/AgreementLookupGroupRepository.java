package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.AgreementLookupGroup;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface AgreementLookupGroupRepository extends JpaRepository<AgreementLookupGroup, Long> {
    Optional<AgreementLookupGroup> findByCode(String code);
    boolean existsByCode(String code);
}
