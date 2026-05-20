package com.captain.requestservice.repository;

import com.captain.requestservice.entity.TaskProgress;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface TaskProgressRepository extends JpaRepository<TaskProgress, Long> {
    java.util.List<TaskProgress> findByRequestId(Long requestId);
}
