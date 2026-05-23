package com.captain.requestservice.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/requests/{id}")
public class RequesterConfirmationController {

    @org.springframework.beans.factory.annotation.Autowired
    private com.captain.requestservice.service.ServiceRequestService service;

    @PostMapping("/confirm")
    public ResponseEntity<Void> confirmCompletion(@PathVariable Long id, @RequestParam(required = false) String feedback) {
        service.confirmCompletion(id, feedback);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/reopen")
    public ResponseEntity<Void> reopenRequest(@PathVariable Long id, @RequestParam String reason) {
        service.reopenRequest(id, reason);
        return ResponseEntity.ok().build();
    }
}
