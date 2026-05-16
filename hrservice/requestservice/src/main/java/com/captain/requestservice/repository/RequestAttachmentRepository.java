package com.captain.requestservice.repository;

import com.captain.requestservice.entity.RequestAttachment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface RequestAttachmentRepository extends JpaRepository<RequestAttachment, Long> {
}
