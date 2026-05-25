package com.captain.authservice.Config;

import com.captain.authservice.entity.User;
import com.captain.authservice.repository.UserRepository;
import com.captain.authservice.security.JwtUtil;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.beans.factory.annotation.Value;
import java.io.IOException;

@Component
public class OAuthSuccessHandler extends SimpleUrlAuthenticationSuccessHandler {
    @Autowired
    private com.captain.authservice.service.AuthService authService;

    @Autowired
    private JwtUtil jwtUtil;

    @Value("${app.frontend.url}")
    private String FrontendUrl;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request,
                                        HttpServletResponse response,
                                        Authentication authentication) throws IOException {
        OAuth2User user = (OAuth2User) authentication.getPrincipal();
        String email = user.getAttribute("email");
        
        // Google sometimes uses 'email' but let's be safe
        if (email == null) {
            email = user.getAttribute("sub"); // Fallback to subject if email is somehow missing
        }

        if (email != null) {
            email = email.toLowerCase();
        }

        System.out.println("OAuth Success Handler: Processing login for " + email);

        User dbUser = authService.processOAuthLogin(email);

        // Account must be pre-created by a Super Admin — self-registration is not allowed
        if (dbUser == null) {
            System.out.println("OAuth Error: User not found in database: " + email);
            response.sendRedirect(FrontendUrl + "/login?error=no_account");
            return;
        }

        if (dbUser.isDeleted()) {
            System.out.println("OAuth Error: Account is disabled: " + email);
            response.sendRedirect(FrontendUrl + "/login?error=account_disabled");
            return;
        }

        // Sync missing info from Google
        boolean changed = false;
        if (dbUser.getFullName() == null || dbUser.getFullName().isEmpty()) {
            dbUser.setFullName(user.getAttribute("name"));
            changed = true;
        }
        if (dbUser.getProfilePicture() == null) {
            String pictureUrl = user.getAttribute("picture");
            if (pictureUrl != null) {
                try {
                    byte[] imageBytes = new org.springframework.web.client.RestTemplate().getForObject(pictureUrl, byte[].class);
                    dbUser.setProfilePicture(imageBytes);
                    changed = true;
                } catch (Exception e) {
                    System.err.println("Failed to download Google profile picture: " + e.getMessage());
                }
            }
        }
        if (changed) {
            authService.saveUser(dbUser); // I need to add this method or use repo
        }

        if (dbUser.is2faEnabled()) {
            System.out.println("OAuth: 2FA required for " + email);
            String tempToken = jwtUtil.generateTempToken(email);
            response.sendRedirect(FrontendUrl + "/verify-otp?token=" + tempToken);
        } else {
            String role = dbUser.getRole() != null ? dbUser.getRole() : "EMPLOYEE";
            System.out.println("OAuth Finalizing: User " + email + " logged in with role " + role);
            
            String accessToken = jwtUtil.generateToken(dbUser.getId(), email, dbUser.getRole(), dbUser.getFullName());
            String refreshToken = jwtUtil.generateRefreshToken(email);

            response.sendRedirect(FrontendUrl + "/login?accessToken=" + accessToken + "&refreshToken=" + refreshToken);
        }
    }
}
