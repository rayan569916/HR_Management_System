package com.captain.requestservice.service;

import com.captain.requestservice.entity.UserPushSubscription;
import com.captain.requestservice.repository.UserPushSubscriptionRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import lombok.Getter;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import nl.martijndwars.webpush.Subscription;
import nl.martijndwars.webpush.Utils;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.security.KeyPair;
import java.security.Security;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class WebPushService {

    @Autowired
    private UserPushSubscriptionRepository subscriptionRepository;

    @Autowired
    private ObjectMapper objectMapper;

    @Value("${vapid.public.key:}")
    private String configuredPublicKey;

    @Value("${vapid.private.key:}")
    private String configuredPrivateKey;

    @Getter
    private String publicKey;
    private String privateKey;
    private PushService pushService;

    @PostConstruct
    public void init() {
        // Register BouncyCastle Provider required for web-push crypto algorithms
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
            Security.addProvider(new BouncyCastleProvider());
        }

        try {
            if (configuredPublicKey != null && !configuredPublicKey.isEmpty() &&
                configuredPrivateKey != null && !configuredPrivateKey.isEmpty()) {
                this.publicKey = configuredPublicKey;
                this.privateKey = configuredPrivateKey;
                System.out.println("✅ WebPushService: Loaded VAPID keys from configuration.");
            } else {
                // Dynamically generate a transient pair if none are configured
                java.security.KeyPairGenerator keyPairGenerator = java.security.KeyPairGenerator.getInstance("ECDH", "BC");
                org.bouncycastle.jce.spec.ECNamedCurveParameterSpec parameterSpec = org.bouncycastle.jce.ECNamedCurveTable.getParameterSpec("prime256v1");
                keyPairGenerator.initialize(parameterSpec, new java.security.SecureRandom());
                java.security.KeyPair keyPair = keyPairGenerator.generateKeyPair();

                byte[] pubBytes = ((org.bouncycastle.jce.interfaces.ECPublicKey) keyPair.getPublic()).getQ().getEncoded(false);
                byte[] privBytes = org.bouncycastle.util.BigIntegers.asUnsignedByteArray(32, ((org.bouncycastle.jce.interfaces.ECPrivateKey) keyPair.getPrivate()).getD());

                this.publicKey = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(pubBytes);
                this.privateKey = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(privBytes);
                System.out.println("ℹ️ WebPushService: Generated transient key pair.");
                System.out.println("👉 VAPID PUBLIC KEY (URL-Safe Base64): " + this.publicKey);
                System.out.println("👉 VAPID PRIVATE KEY (URL-Safe Base64): " + this.privateKey);
            }

            this.pushService = new PushService(this.publicKey, this.privateKey, "mailto:info@captaintechnologies.info");
        } catch (Exception e) {
            System.err.println("❌ Failed to initialize WebPushService: " + e.getMessage());
            e.printStackTrace();
        }
    }

    @org.springframework.scheduling.annotation.Async
    public void sendPush(Long userId, String title, String body, String actionUrl) {
        List<UserPushSubscription> subscriptions = subscriptionRepository.findByUserIdAndIsActiveTrue(userId);
        if (subscriptions.isEmpty()) {
            return;
        }

        Map<String, Object> notificationPayload = new HashMap<>();
        Map<String, Object> notificationData = new HashMap<>();
        notificationData.put("title", title);
        notificationData.put("body", body);
        notificationData.put("vibrate", new int[]{1000, 200, 1000, 200, 600}); // Premium 3-second haptic pattern
        
        Map<String, Object> customData = new HashMap<>();
        customData.put("url", actionUrl);
        notificationData.put("data", customData);
        
        notificationPayload.put("notification", notificationData);

        try {
            String payloadJson = objectMapper.writeValueAsString(notificationPayload);

            for (UserPushSubscription sub : subscriptions) {
                try {
                    Subscription subscription = new Subscription(
                        sub.getEndpoint(),
                        new Subscription.Keys(sub.getP256dh(), sub.getAuth())
                    );

                    Notification notification = new Notification(subscription, payloadJson);
                    pushService.send(notification);
                    System.out.println("🚀 WebPush: Sent notification to endpoint: " + sub.getEndpoint());
                } catch (Exception ex) {
                    System.err.println("⚠️ WebPush: Failed sending to subscription " + sub.getId() + ": " + ex.getMessage());
                    // If endpoint is invalid or expired, deactivate it
                    if (ex.getMessage().contains("404") || ex.getMessage().contains("410")) {
                        sub.setActive(false);
                        subscriptionRepository.save(sub);
                        System.out.println("🗑️ WebPush: Deactivated dead subscription: " + sub.getId());
                    }
                }
            }
        } catch (Exception e) {
            System.err.println("❌ WebPush: Failed to serialize push payload: " + e.getMessage());
        }
    }
}
