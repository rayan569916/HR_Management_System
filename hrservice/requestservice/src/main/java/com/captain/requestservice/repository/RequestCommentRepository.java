package com.captain.requestservice.repository;

import com.captain.requestservice.entity.RequestComment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface RequestCommentRepository extends JpaRepository<RequestComment, Long> {
    java.util.List<RequestComment> findByRequestId(Long requestId);
}
