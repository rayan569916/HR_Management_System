import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UserManagementComponent } from './users/users.component';
import { DepartmentManagementComponent } from './departments/departments.component';
import { BannersAdminComponent } from './banners/banners.component';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, UserManagementComponent, DepartmentManagementComponent, BannersAdminComponent],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})
export class Admin {
  activeTab = signal<'users' | 'departments' | 'banners'>('users');
}
