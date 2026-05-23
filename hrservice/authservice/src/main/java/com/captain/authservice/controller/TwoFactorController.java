package com.captain.authservice.controller;

import com.captain.authservice.service.TwoFactorService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import com.captain.authservice.entity.User;
import com.captain.authservice.security.JwtUtil;
import java.util.Map;
import java.util.Collections;
import java.util.HashMap;



@RestController
@RequestMapping("/auth")
public class TwoFactorController {
    @Autowired
    private TwoFactorService service;

    @Autowired
    private JwtUtil jwtUtil;

    @PostMapping("/verify-otp")
    public Map<String,Object> verifyOtp(@RequestParam String token, @RequestParam int code){
//        String validatedToken = service.verifyOtp(token,code);
//        Map<String,String> response = new HashMap();
//        response.put("token",validatedToken);

        return service.verifyOtp(token,code);
    }

    @PostMapping("/enable-2fa")
    public Map<String,String> enable2FA(@RequestHeader("Authorization") String authHeader){
        String newToken  = authHeader.replace("Bearer ","");
        String qrUrl = service.enable2FA(newToken);
        Map<String, String> response = new HashMap();
        response.put("qrUrl",qrUrl);

        return response;
    }

}