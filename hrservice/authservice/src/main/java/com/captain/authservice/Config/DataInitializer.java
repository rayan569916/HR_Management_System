package com.captain.authservice.Config;

import com.captain.authservice.entity.User;
import com.captain.authservice.repository.UserRepository;
import com.captain.authservice.service.AuthService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.beans.factory.annotation.Autowired;

@Component
public class DataInitializer implements CommandLineRunner {

    @Autowired
    private UserRepository repository;

    @Autowired
    private AuthService authService;

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        String adminEmail = "info@captaintechnologies.info";
        if (repository.findByEmail(adminEmail).isEmpty()) {
            User admin = new User();
            admin.setEmail(adminEmail);
            admin.setFullName("Captain Super Admin");
            admin.setPassword("admin"); // Will be encoded by AuthService.register
            admin.setRole("SUPER_ADMIN");
            
            authService.register(admin);
            System.out.println("Default Super Admin created: " + adminEmail + " / admin");
        }
    }
}
