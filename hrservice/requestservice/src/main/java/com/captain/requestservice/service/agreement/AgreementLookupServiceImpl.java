package com.captain.requestservice.service.agreement;

import com.captain.requestservice.dto.agreement.AgreementDtos.*;
import com.captain.requestservice.entity.agreement.AgreementLookupGroup;
import com.captain.requestservice.entity.agreement.AgreementLookupValue;
import com.captain.requestservice.repository.agreement.AgreementLookupGroupRepository;
import com.captain.requestservice.repository.agreement.AgreementLookupValueRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AgreementLookupServiceImpl implements AgreementLookupService {

    private final AgreementLookupGroupRepository groupRepository;
    private final AgreementLookupValueRepository valueRepository;

    @Override
    public List<LookupGroupResponse> getAllGroups() {
        return groupRepository.findAll().stream().map(this::mapGroup).collect(Collectors.toList());
    }

    @Override
    public LookupGroupResponse getGroupById(Long id) {
        return groupRepository.findById(id).map(this::mapGroup)
                .orElseThrow(() -> new RuntimeException("Lookup group not found: " + id));
    }

    @Override
    public LookupGroupResponse getGroupByCode(String code) {
        return groupRepository.findByCode(code).map(this::mapGroup)
                .orElseThrow(() -> new RuntimeException("Lookup group not found: " + code));
    }

    @Override
    @Transactional
    public LookupGroupResponse createGroup(LookupGroupRequest request) {
        if (groupRepository.existsByCode(request.getCode())) {
            throw new RuntimeException("Lookup group with code '" + request.getCode() + "' already exists");
        }
        AgreementLookupGroup group = new AgreementLookupGroup();
        group.setCode(request.getCode().toUpperCase());
        group.setName(request.getName());
        group.setDescription(request.getDescription());
        group.setActive(request.isActive());
        return mapGroup(groupRepository.save(group));
    }

    @Override
    @Transactional
    public LookupGroupResponse updateGroup(Long id, LookupGroupRequest request) {
        AgreementLookupGroup group = groupRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Lookup group not found: " + id));
        group.setName(request.getName());
        group.setDescription(request.getDescription());
        group.setActive(request.isActive());
        // code is immutable after creation
        return mapGroup(groupRepository.save(group));
    }

    @Override
    @Transactional
    public LookupGroupResponse addValue(Long groupId, LookupValueRequest request) {
        AgreementLookupGroup group = groupRepository.findById(groupId)
                .orElseThrow(() -> new RuntimeException("Lookup group not found: " + groupId));
        AgreementLookupValue val = new AgreementLookupValue();
        val.setGroup(group);
        val.setValue(request.getValue());
        val.setLabel(request.getLabel());
        val.setDisplayOrder(request.getDisplayOrder() != null ? request.getDisplayOrder() : group.getValues().size());
        val.setActive(request.isActive());
        group.getValues().add(val);
        return mapGroup(groupRepository.save(group));
    }

    @Override
    @Transactional
    public LookupGroupResponse updateValue(Long valueId, LookupValueRequest request) {
        AgreementLookupValue val = valueRepository.findById(valueId)
                .orElseThrow(() -> new RuntimeException("Lookup value not found: " + valueId));
        val.setValue(request.getValue());
        val.setLabel(request.getLabel());
        val.setDisplayOrder(request.getDisplayOrder());
        val.setActive(request.isActive());
        valueRepository.save(val);
        return mapGroup(val.getGroup());
    }

    @Override
    @Transactional
    public void deleteValue(Long valueId) {
        valueRepository.deleteById(valueId);
    }

    @Override
    public List<LookupValueResponse> getActiveValuesByCode(String code) {
        return valueRepository.findByGroupCodeAndActiveTrue(code).stream()
                .map(this::mapValue).collect(Collectors.toList());
    }

    private LookupGroupResponse mapGroup(AgreementLookupGroup entity) {
        LookupGroupResponse r = new LookupGroupResponse();
        r.setId(entity.getId());
        r.setCode(entity.getCode());
        r.setName(entity.getName());
        r.setDescription(entity.getDescription());
        r.setActive(entity.isActive());
        r.setValues(entity.getValues().stream().map(this::mapValue).collect(Collectors.toList()));
        return r;
    }

    private LookupValueResponse mapValue(AgreementLookupValue entity) {
        LookupValueResponse r = new LookupValueResponse();
        r.setId(entity.getId());
        r.setValue(entity.getValue());
        r.setLabel(entity.getLabel());
        r.setDisplayOrder(entity.getDisplayOrder());
        r.setActive(entity.isActive());
        return r;
    }
}
