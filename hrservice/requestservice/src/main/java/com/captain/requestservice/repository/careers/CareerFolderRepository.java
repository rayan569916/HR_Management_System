package com.captain.requestservice.repository.careers;

import com.captain.requestservice.entity.careers.CareerFolder;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface CareerFolderRepository extends JpaRepository<CareerFolder, Long> {
    Optional<CareerFolder> findByIsBinTrue();
    Optional<CareerFolder> findByIsUnassignedTrue();
}
