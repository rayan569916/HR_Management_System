package com.captain.requestservice.repository.agreement;

import com.captain.requestservice.entity.agreement.Agreement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface AgreementRepository extends JpaRepository<Agreement, Long> {
}
