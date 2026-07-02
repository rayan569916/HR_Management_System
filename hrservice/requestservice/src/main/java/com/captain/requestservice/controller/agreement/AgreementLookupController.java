package com.captain.requestservice.controller.agreement;

import com.captain.requestservice.dto.agreement.AgreementDtos.*;
import com.captain.requestservice.service.agreement.AgreementLookupService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class AgreementLookupController {

    private final AgreementLookupService lookupService;

    /** Admin: list all lookup groups */
    @GetMapping("/admin/agreements/lookups")
    public ResponseEntity<List<LookupGroupResponse>> getAllGroups() {
        return ResponseEntity.ok(lookupService.getAllGroups());
    }

    /** Admin: get one group by id */
    @GetMapping("/admin/agreements/lookups/{id}")
    public ResponseEntity<LookupGroupResponse> getGroup(@PathVariable Long id) {
        return ResponseEntity.ok(lookupService.getGroupById(id));
    }

    /** Admin: create a new lookup group */
    @PostMapping("/admin/agreements/lookups")
    public ResponseEntity<LookupGroupResponse> createGroup(@RequestBody LookupGroupRequest request) {
        return ResponseEntity.ok(lookupService.createGroup(request));
    }

    /** Admin: update a lookup group (name/description/active; code is immutable) */
    @PutMapping("/admin/agreements/lookups/{id}")
    public ResponseEntity<LookupGroupResponse> updateGroup(@PathVariable Long id, @RequestBody LookupGroupRequest request) {
        return ResponseEntity.ok(lookupService.updateGroup(id, request));
    }

    /** Admin: add a value to a group */
    @PostMapping("/admin/agreements/lookups/{groupId}/values")
    public ResponseEntity<LookupGroupResponse> addValue(@PathVariable Long groupId, @RequestBody LookupValueRequest request) {
        return ResponseEntity.ok(lookupService.addValue(groupId, request));
    }

    /** Admin: update a specific value */
    @PutMapping("/admin/agreements/lookups/values/{valueId}")
    public ResponseEntity<LookupGroupResponse> updateValue(@PathVariable Long valueId, @RequestBody LookupValueRequest request) {
        return ResponseEntity.ok(lookupService.updateValue(valueId, request));
    }

    /** Admin: delete a specific value */
    @DeleteMapping("/admin/agreements/lookups/values/{valueId}")
    public ResponseEntity<Void> deleteValue(@PathVariable Long valueId) {
        lookupService.deleteValue(valueId);
        return ResponseEntity.noContent().build();
    }

    /** Public (authenticated): get active values for a lookup group by code — used on the fill screen */
    @GetMapping("/agreements/lookups/by-code/{code}")
    public ResponseEntity<List<LookupValueResponse>> getValuesByCode(@PathVariable String code) {
        return ResponseEntity.ok(lookupService.getActiveValuesByCode(code));
    }
}
