package com.captain.requestservice.controller;

import java.util.List;
import java.util.Map;
import java.util.ArrayList;
import java.util.HashMap;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.transaction.annotation.Transactional;

import com.captain.requestservice.entity.Department;
import com.captain.requestservice.repository.DepartmentRepository;
import com.captain.requestservice.repository.UserRepository;

@RestController
@RequestMapping("/all-users")
@Transactional(readOnly = true)
public class AllUserController {

    @Autowired
    private DepartmentRepository departmentRepository;

    @Autowired
    private UserRepository userRepository;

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

    @GetMapping("/users")
    public List<Map<String, Object>> getAllUsers() {
        List<com.captain.requestservice.entity.User> users = userRepository.findActiveUsers();
        List<Map<String, Object>> userList = new ArrayList<>();
        for (com.captain.requestservice.entity.User user : users) {
            Map<String, Object> map = new HashMap<>();
            map.put("id", user.getId());
            map.put("name",
                    user.getFullName() != null && !user.getFullName().isBlank() ? user.getFullName() : user.getName());
            map.put("role", user.getRole());
            map.put("email", user.getEmail());
            map.put("departmentId", user.getDepartment() != null ? user.getDepartment().getId() : null);
            map.put("positionDescription", user.getPositionDescription());
            userList.add(map);
        }
        return userList;
    }
}
