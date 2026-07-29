package com.captain.requestservice.repository.careers;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.captain.requestservice.entity.careers.Country;

@Repository
public interface CountryRepository extends JpaRepository<Country, Long> {
    
}
