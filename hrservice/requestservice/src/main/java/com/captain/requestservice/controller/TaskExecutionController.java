package com.captain.requestservice.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/requests/{id}")
public class TaskExecutionController {

    @PostMapping("/start")
    public ResponseEntity<Void> startTask(@PathVariable Long id) {
        // TODO: Implement task start
        return ResponseEntity.ok().build();
    }

    @PostMapping("/progress")
    public ResponseEntity<Void> updateProgress(@PathVariable Long id, @RequestParam String note) {
        // TODO: Implement progress update
        return ResponseEntity.ok().build();
    }

    @PostMapping("/complete")
    public ResponseEntity<Void> completeTask(@PathVariable Long id) {
        // TODO: Implement task completion
        return ResponseEntity.ok().build();
    }
}
