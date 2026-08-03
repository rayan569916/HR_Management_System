package com.captain.api_gateway.config;

import org.springframework.boot.web.codec.CodecCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.codec.ServerCodecConfigurer;

/**
 * Raises the in-memory buffer limit for Spring Cloud Gateway (WebFlux).
 * Without this, multipart file uploads (photo, CV, iqama) that exceed the
 * default 256 KB limit cause a DataBufferLimitException and the request
 * fails before it reaches the downstream service.
 */
@Configuration
public class GatewayConfig {

    private static final int MAX_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

    /**
     * Customises the server-side codecs used by Spring Cloud Gateway
     * to accept bodies up to 20 MB.
     */
    @Bean
    public CodecCustomizer codecCustomizer() {
        return configurer -> configurer
                .defaultCodecs()
                .maxInMemorySize(MAX_SIZE_BYTES);
    }
}
