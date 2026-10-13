package com.captain.requestservice.repository;

import com.captain.requestservice.entity.GalleryImage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GalleryImageRepository extends JpaRepository<GalleryImage, Long> {

    List<GalleryImage> findByIsActiveTrueOrderByDisplayOrderAsc();

    List<GalleryImage> findAllByOrderByDisplayOrderAsc();

    @Query("SELECT COALESCE(MAX(g.displayOrder), 0) FROM GalleryImage g")
    Integer findMaxDisplayOrder();
}
