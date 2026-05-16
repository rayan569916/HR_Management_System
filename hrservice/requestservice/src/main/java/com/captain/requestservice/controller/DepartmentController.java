package com.captain.requestservice.controller;

import com.captain.requestservice.entity.Department;
import com.captain.requestservice.repository.DepartmentRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/admin/departments")
public class DepartmentController {

    @Autowired
    private DepartmentRepository departmentRepository;

    @PostMapping
    public Department createDepartment(@RequestBody Department department) {
        return departmentRepository.save(department);
    }

    @GetMapping
    public List<Department> getAllDepartments() {
        return departmentRepository.findAll();
    }

    @PutMapping("/{id}")
    public Department updateDepartment(@PathVariable Long id, @RequestBody Department details) {
        Department department = departmentRepository.findById(id).orElseThrow();
        department.setName(details.getName());
        department.setManagerId(details.getManagerId());
        return departmentRepository.save(department);
    }
}
