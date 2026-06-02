package com.captain.requestservice.repository;

import com.captain.requestservice.entity.EmployeeWallet;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface EmployeeWalletRepository extends JpaRepository<EmployeeWallet, Long> {
    Optional<EmployeeWallet> findByUserId(Long userId);
}
