package com.captain.api_gateway.filter;

import com.captain.api_gateway.util.JwtUtlil;
import org.springframework.cloud.gateway.filter.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.core.Ordered;
import reactor.core.publisher.Mono;

import java.time.Duration;

@Component
public class JwtGatewayFilter implements GlobalFilter, Ordered {
    @Autowired
    private JwtUtlil jwtUtlil;

    @Value("http://${AUTH_SERVICE_HOST:localhost}:${AUTH_SERVICE_PORT:8080}")
    private String authServiceUrl;

    @Override
    public int getOrder() {
        return -1; // Run before other filters
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();

        // Check if the path is a public one (e.g., auth)
        String path = request.getURI().getPath();

        if (isPublicPath(path) || request.getMethod() == org.springframework.http.HttpMethod.OPTIONS) {
            System.out.println("Gateway: Public path bypassed auth: " + path);
            return chain.filter(exchange);
        }

        // Validate JWT for other routes
        if (!request.getHeaders().containsKey(HttpHeaders.AUTHORIZATION)) {
            System.out.println("Gateway: Missing Authorization header for path: " + path);
            exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
            return exchange.getResponse().setComplete();
        }

        String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            System.out.println("Gateway: Invalid Authorization header format for path: " + path);
            exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
            return exchange.getResponse().setComplete();
        }

        String token = authHeader.substring(7);
        if (!jwtUtlil.validateToken(token)) {
            System.out.println("Gateway: Token validation failed for path: " + path);
            exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
            return exchange.getResponse().setComplete();
        }

        // Extract information and pass to downstream
        String username = jwtUtlil.extractUsername(token);
        String type = jwtUtlil.getType(token);

        System.out.println("Incoming path: " + path);
        System.out.println("JWT valid: " + jwtUtlil.validateToken(token));
        System.out.println("Username: " + username);
        System.out.println("Calling account-status...");

        if (path.startsWith("/api/admin") || path.startsWith("/admin") ||
            path.startsWith("/api/users") || path.startsWith("/users")) {
            ServerHttpRequest mutatedRequest = request.mutate()
                    .header("X-User-Name", username)
                    .header("X-Token-Type", type)
                    .build();

            return chain.filter(exchange.mutate().request(mutatedRequest).build());
        }

        return WebClient.create(authServiceUrl)
                .get()
                .uri(uriBuilder -> uriBuilder
                        .path("/auth/account-status")
                        .queryParam("username", username)
                        .build())
                .retrieve()
                .bodyToMono(AccountStatusResponse.class)
                .timeout(Duration.ofSeconds(2))
                .flatMap(status -> {
                    System.out.println("Account active: " + status.active());
                    if (status == null || !status.active()) {
                        System.out.println("Gateway: Account is disabled for username: " + username);
                        exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
                        return exchange.getResponse().setComplete();
                    }

                    ServerHttpRequest mutatedRequest = request.mutate()
                            .header("X-User-Name", username)
                            .header("X-Token-Type", type)
                            .build();

                    return chain.filter(exchange.mutate().request(mutatedRequest).build());
                })
                .onErrorResume(error -> {
                    System.out.println("Gateway: Failed to validate account status: " + error.getMessage());
                    exchange.getResponse().setStatusCode(HttpStatus.SERVICE_UNAVAILABLE);
                    System.out.println(error);
        System.out.println("Gateway Error Type: " + error.getClass().getName());
        System.out.println("Gateway Error Message: " + error.getMessage());
                    return exchange.getResponse().setComplete();
                });
//        ServerHttpRequest mutatedRequest = request.mutate()
//                .header("X-User-Name", username)
//                .header("X-Token-Type", type)
//                .build();
//
//        return chain.filter(exchange.mutate().request(mutatedRequest).build());
    }

    private record AccountStatusResponse(boolean active) {
    }

    private boolean isPublicPath(String path) {
        return path.startsWith("/api/auth") || path.startsWith("/auth") ||
                path.startsWith("/api/oauth2") || path.startsWith("/oauth2") ||
                path.startsWith("/api/login") || path.startsWith("/login") ||
                path.startsWith("/api/public/") || path.startsWith("/public/") ||
                path.endsWith("/vapid-public-key") ||
                path.endsWith("/banners/active") ||
                isPublicCareersPath(path) ||
                path.matches(".*(?:/api)?/users/.*/avatar$") ||
                path.matches(".*(?:/api)?/admin/agreements/templates/\\d+/image$");
    }

    private boolean isPublicCareersPath(String path) {
        return path.matches("^/(api/)?careers/(positions|countries|states|languages)/?$")
                || path.matches("^/(api/)?careers/apply/?$");
    }
}
