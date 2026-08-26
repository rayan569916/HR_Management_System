package com.captain.requestservice.repository.careers;

import com.captain.requestservice.entity.careers.CareerApplication;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

@Repository
public interface CareerApplicationRepository extends JpaRepository<CareerApplication, Long>, JpaSpecificationExecutor<CareerApplication> {
    long countByFolderId(Long folderId);
    java.util.List<CareerApplication> findByFolderId(Long folderId);
}

