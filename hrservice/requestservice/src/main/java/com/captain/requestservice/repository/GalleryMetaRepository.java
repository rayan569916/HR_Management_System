package com.captain.requestservice.repository;

import com.captain.requestservice.entity.GalleryMeta;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface GalleryMetaRepository extends JpaRepository<GalleryMeta, Integer> {

    @Modifying
    @Query("UPDATE GalleryMeta m SET m.version = m.version + 1, m.updatedAt = CURRENT_TIMESTAMP WHERE m.id = 1")
    void incrementVersion();
}
