package com.captain.requestservice.controller;

import java.util.List;
import java.util.Map;
import java.util.ArrayList;
import java.util.HashMap;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.captain.requestservice.entity.Department;
import com.captain.requestservice.repository.DepartmentRepository;

@RestController
@RequestMapping("/all-users")
public class AllUserController {

    @Autowired
    private DepartmentRepository departmentRepository;

    @GetMapping("/alldepartments")
    public List<Map<String, Object>> getAllDepartments() {
        List<Department> departments = departmentRepository.findAll();
        List<Map<String, Object>> departmentNames = new ArrayList<>();
        for (Department department : departments) {
            Map<String, Object> map = new HashMap<>();
            map.put("id", department.getId());
            map.put("name", department.getName());
            departmentNames.add(map);
        }
        return departmentNames;
    }
}
