package com.captain.api_gateway;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import java.util.List;

import org.springframework.context.annotation.Bean;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.CorsWebFilter;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;

@SpringBootApplication
public class ApiGatewayApplication {

	public static void main(String[] args) {
		SpringApplication.run(ApiGatewayApplication.class, args);
	}

	@Bean
	public CorsWebFilter corsWebFilter() {
		CorsConfiguration corsConfig = new CorsConfiguration();
		corsConfig.setAllowedOriginPatterns(List.of("*"));
		corsConfig.setMaxAge(3600L);
		corsConfig.addAllowedMethod("*");
		corsConfig.addAllowedHeader("*");
		corsConfig.setAllowCredentials(true);

		UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
		source.registerCorsConfiguration("/**", corsConfig);

		return new CorsWebFilter(source);
	}

	@Bean
	public org.springframework.cloud.gateway.filter.GlobalFilter deduplicateCorsFilter() {
		return (exchange, chain) -> chain.filter(exchange).then(reactor.core.publisher.Mono.fromRunnable(() -> {
			org.springframework.http.HttpHeaders headers = exchange.getResponse().getHeaders();
			List<String> origins = headers.get(org.springframework.http.HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN);
			if (origins != null && origins.size() > 1) {
				headers.set(org.springframework.http.HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, origins.get(0));
			}
			List<String> credentials = headers.get(org.springframework.http.HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS);
			if (credentials != null && credentials.size() > 1) {
				headers.set(org.springframework.http.HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, credentials.get(0));
			}
		}));
	}
}
