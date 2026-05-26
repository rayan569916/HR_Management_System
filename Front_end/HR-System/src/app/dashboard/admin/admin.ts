import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UserManagementComponent } from './users/users.component';
import { DepartmentManagementComponent } from './departments/departments.component';
import { BannersAdminComponent } from './banners/banners.component';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, UserManagementComponent, DepartmentManagementComponent, BannersAdminComponent],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})
export class Admin {
  activeTab = signal<'users' | 'departments' | 'banners'>('users');
  authService=inject(AuthService);
  userRole = signal<string>(this.authService.getUserRole()!);
}
