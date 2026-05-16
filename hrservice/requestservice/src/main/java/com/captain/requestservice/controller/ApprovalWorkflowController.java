package com.captain.requestservice.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/requests/{id}")
public class ApprovalWorkflowController {

    @Autowired
    private com.captain.requestservice.service.ServiceRequestService service;

    @PostMapping("/approve")
    public ResponseEntity<Void> approveRequest(@PathVariable Long id, @RequestParam(required = false) String remarks) {
        service.approveRequest(id, remarks);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/reject")
    public ResponseEntity<Void> rejectRequest(@PathVariable Long id, @RequestParam String remarks) {
        service.rejectRequest(id, remarks);
        return ResponseEntity.ok().build();
    }
}
