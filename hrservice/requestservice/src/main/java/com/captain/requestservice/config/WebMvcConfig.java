package com.captain.requestservice.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;
import java.nio.file.Paths;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // Use toAbsolutePath().toUri() to produce a valid file URI on all OS (including Windows)
        Path uploadDir = Paths.get("uploads/agreements/templates/images").toAbsolutePath();
        String resourceLocation = uploadDir.toUri().toString();
        if (!resourceLocation.endsWith("/")) {
            resourceLocation += "/";
        }

        registry.addResourceHandler("/public/images/templates/**")
                .addResourceLocations(resourceLocation)
                .setCachePeriod(3600); // 1 hour cache

        Path careerUploadDir = Paths.get("uploads/careers").toAbsolutePath();
        String careerResourceLocation = careerUploadDir.toUri().toString();
        if (!careerResourceLocation.endsWith("/")) {
            careerResourceLocation += "/";
        }

        registry.addResourceHandler("/public/images/careers/**")
                .addResourceLocations(careerResourceLocation)
                .setCachePeriod(3600); // 1 hour cache

        Path chatUploadDir = Paths.get("uploads/chats").toAbsolutePath();
        String chatResourceLocation = chatUploadDir.toUri().toString();
        if (!chatResourceLocation.endsWith("/")) {
            chatResourceLocation += "/";
        }

        registry.addResourceHandler("/public/files/chats/**")
                .addResourceLocations(chatResourceLocation)
                .setCachePeriod(0); // No cache — always serve latest

        Path galleryUploadDir = Paths.get("uploads/gallery").toAbsolutePath();
        String galleryResourceLocation = galleryUploadDir.toUri().toString();
        if (!galleryResourceLocation.endsWith("/")) {
            galleryResourceLocation += "/";
        }

        registry.addResourceHandler("/public/images/gallery/**")
                .addResourceLocations(galleryResourceLocation)
                .setCachePeriod(31536000); // 1 year cache
    }
}
