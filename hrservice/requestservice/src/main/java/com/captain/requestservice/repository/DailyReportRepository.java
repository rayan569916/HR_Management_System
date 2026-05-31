package com.captain.requestservice.repository;

import com.captain.requestservice.entity.DailyReport;
import com.captain.requestservice.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Optional;

@Repository
public interface DailyReportRepository extends JpaRepository<DailyReport, Long> {
    Optional<DailyReport> findByUserAndReportDate(User user, LocalDate reportDate);
    Page<DailyReport> findByUserOrderByReportDateDesc(User user, Pageable pageable);
    Page<DailyReport> findByUserAndReportDateBetween(User user, LocalDate startDate, LocalDate endDate, Pageable pageable);
    Page<DailyReport> findByReportDateBetween(LocalDate startDate, LocalDate endDate, Pageable pageable);
    Page<DailyReport> findAllByOrderByReportDateDesc(Pageable pageable);
}
