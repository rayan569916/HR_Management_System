package com.captain.requestservice.config;

import com.captain.requestservice.security.JwtFilter;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import jakarta.servlet.http.HttpServletResponse;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Autowired
    private JwtFilter jwtFilter;

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/internal/**").permitAll()
                        .requestMatchers("/requests/approvals/admin/**").hasAnyRole("ADMINISTRATOR", "SUPER_ADMIN")
                        .requestMatchers("/requests/approvals/department/**").hasAnyRole("DEPARTMENT_MANAGER", "SUPER_ADMIN")
                        .requestMatchers("/requests/banners/active").permitAll()
                        .requestMatchers("/requests/banners/**").hasRole("SUPER_ADMIN")
                        // VAPID public key is a public endpoint - no auth required
                        .requestMatchers("/requests/notifications/vapid-public-key").permitAll()
                        .requestMatchers("/requests/api/v1/notifications/vapid-public-key").permitAll()
                        .requestMatchers(org.springframework.http.HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/public/**").permitAll()
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/admin/agreements/templates/*/image").permitAll()
                        .requestMatchers("/requests/**").authenticated()
                        .requestMatchers("/payroll/**").authenticated()
                        .requestMatchers("/careers/management/**").authenticated()
                        .requestMatchers("/all-users/**").permitAll()
                        .requestMatchers("/users/**").permitAll()
                        .requestMatchers("/careers/**").permitAll()
                        .anyRequest().authenticated()
                )
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((request, response, authException) -> {
                            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                            response.setContentType("application/json");
                            response.getWriter().write("{\"error\": \"Unauthorized\"}");
                        })
                )
                .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
