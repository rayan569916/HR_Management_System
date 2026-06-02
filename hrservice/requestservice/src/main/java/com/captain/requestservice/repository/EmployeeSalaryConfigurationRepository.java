package com.captain.requestservice.repository;

import com.captain.requestservice.entity.EmployeeSalaryConfiguration;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface EmployeeSalaryConfigurationRepository extends JpaRepository<EmployeeSalaryConfiguration, Long> {
    Optional<EmployeeSalaryConfiguration> findFirstByUserIdAndActiveTrueOrderByEffectiveDateDesc(Long userId);
    List<EmployeeSalaryConfiguration> findByUserIdOrderByEffectiveDateDesc(Long userId);

    @Query("select c from EmployeeSalaryConfiguration c join fetch c.user u where c.active = true order by coalesce(u.fullName, u.name) asc")
    List<EmployeeSalaryConfiguration> findByActiveTrueOrderByUserFullNameAsc();
}
