package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.AgreementLookupValue;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AgreementLookupValueRepository extends JpaRepository<AgreementLookupValue, Long> {
    List<AgreementLookupValue> findByGroupIdAndActiveTrue(Long groupId);
    List<AgreementLookupValue> findByGroupCodeAndActiveTrue(String code);
}
