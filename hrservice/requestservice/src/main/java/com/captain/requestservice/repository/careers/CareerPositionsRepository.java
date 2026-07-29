package com.captain.requestservice.repository.careers;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.captain.requestservice.entity.careers.CareerPositions;

@Repository
public interface CareerPositionsRepository extends JpaRepository<CareerPositions,Long> {
    
}
