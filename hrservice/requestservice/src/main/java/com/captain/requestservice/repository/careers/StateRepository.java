package com.captain.requestservice.repository.careers;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.captain.requestservice.entity.careers.State;

@Repository
public interface StateRepository extends JpaRepository<State, Long> {

    @Query("SELECT s FROM State s WHERE s.country.countryId = :countryId")
    List<State> findByCountryId(@Param("countryId") Long countryId);
}

