import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UserManagementComponent } from './users/users.component';
import { DepartmentManagementComponent } from './departments/departments.component';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, UserManagementComponent, DepartmentManagementComponent],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})
export class Admin {
  activeTab = signal<'users' | 'departments'>('users');
}
