package com.captain.requestservice.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;

@Component
public class JwtFilter extends OncePerRequestFilter {

    @Autowired
    private JwtUtil jwtUtil;

    @Autowired
    private com.captain.requestservice.repository.UserRepository userRepository;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        String authHeader = request.getHeader("Authorization");
        String token = null;
        String username = null;

        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            token = authHeader.substring(7);
            try {
                if (jwtUtil.validateToken(token)) {
                    username = jwtUtil.extractUsername(token);
                    System.out.println("JwtFilter: Token validated for " + username);
                } else {
                    System.out.println("JwtFilter: Token validation failed for token starting with: " + token.substring(0, 10));
                }
            } catch (Exception e) {
                System.out.println("JwtFilter: ERROR during token processing: " + e.getMessage());
                e.printStackTrace();
            }
        } else {
            System.out.println("JwtFilter: No valid Authorization header found");
        }

        if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {
            String role = jwtUtil.extractRole(token);
            if (role == null) role = "USER";
            System.out.println("JwtFilter: Setting authentication for " + username + " with role " + role);
            
            Long userId = jwtUtil.extractUserId(token);
            if (userId == null && username != null) {
                // Fallback for older tokens that don't have the userId claim
                try {
                    com.captain.requestservice.entity.User u = userRepository.findByName(username).orElse(null);
                    if (u != null) {
                        userId = u.getId();
                    }
                } catch (Exception ex) {
                    System.out.println("JwtFilter: Could not look up fallback userId for " + username);
                }
            }
            
            System.out.println("JwtFilter: Extracted userId=" + userId + " for user " + username);
            UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                    username, null, Collections.singletonList(new SimpleGrantedAuthority("ROLE_" + role)));
            
            java.util.Map<String, Object> details = new java.util.HashMap<>();
            details.put("userId", userId);
            details.put("remoteAddress", new WebAuthenticationDetailsSource().buildDetails(request).getRemoteAddress());
            
            authToken.setDetails(details);
            SecurityContextHolder.getContext().setAuthentication(authToken);
        }

        filterChain.doFilter(request, response);
    }
}
