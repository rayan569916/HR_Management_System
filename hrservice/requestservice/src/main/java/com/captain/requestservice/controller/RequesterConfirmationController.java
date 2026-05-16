package com.captain.requestservice.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/requests/{id}")
public class RequesterConfirmationController {

    @PostMapping("/confirm")
    public ResponseEntity<Void> confirmCompletion(@PathVariable Long id, @RequestParam(required = false) String feedback) {
        // TODO: Implement confirmation to close request
        return ResponseEntity.ok().build();
    }

    @PostMapping("/reopen")
    public ResponseEntity<Void> reopenRequest(@PathVariable Long id, @RequestParam String reason) {
        // TODO: Implement reopening request
        return ResponseEntity.ok().build();
    }
}
