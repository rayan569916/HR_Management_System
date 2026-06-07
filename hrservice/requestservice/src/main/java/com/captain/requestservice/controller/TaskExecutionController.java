package com.captain.requestservice.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/requests/{id}")
public class TaskExecutionController {

    @org.springframework.beans.factory.annotation.Autowired
    private com.captain.requestservice.service.ServiceRequestService service;

    @PostMapping("/start")
    public ResponseEntity<Void> startTask(@PathVariable Long id, @RequestBody(required = false) java.util.Map<String, String> body) {
        service.startTask(id, body != null ? body.get("note") : null);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/progress")
    public ResponseEntity<Void> updateProgress(@PathVariable Long id, @RequestParam String note) {
        service.updateTaskProgress(id, note);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/complete")
    public ResponseEntity<Void> completeTask(@PathVariable Long id, @RequestBody(required = false) java.util.Map<String, String> body) {
        service.completeTask(id, body != null ? body.get("note") : null);
        return ResponseEntity.ok().build();
    }
}
