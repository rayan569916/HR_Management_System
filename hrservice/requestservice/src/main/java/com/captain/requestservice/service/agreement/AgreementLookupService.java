package com.captain.requestservice.service.agreement;

import com.captain.requestservice.dto.agreement.AgreementDtos.*;
import java.util.List;

public interface AgreementLookupService {
    List<LookupGroupResponse> getAllGroups();
    LookupGroupResponse getGroupById(Long id);
    LookupGroupResponse getGroupByCode(String code);
    LookupGroupResponse createGroup(LookupGroupRequest request);
    LookupGroupResponse updateGroup(Long id, LookupGroupRequest request);

    LookupGroupResponse addValue(Long groupId, LookupValueRequest request);
    LookupGroupResponse updateValue(Long valueId, LookupValueRequest request);
    void deleteValue(Long valueId);

    /** Public endpoint: get active values for a group by code (used on fill screen) */
    List<LookupValueResponse> getActiveValuesByCode(String code);
}
