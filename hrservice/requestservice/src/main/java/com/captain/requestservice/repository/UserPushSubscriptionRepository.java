package com.captain.requestservice.repository;

import com.captain.requestservice.entity.UserPushSubscription;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface UserPushSubscriptionRepository extends JpaRepository<UserPushSubscription, Long> {
    Optional<UserPushSubscription> findByEndpoint(String endpoint);
    List<UserPushSubscription> findByUserIdAndIsActiveTrue(Long userId);
}
