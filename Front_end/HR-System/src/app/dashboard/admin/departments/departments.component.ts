import { Component, OnInit, inject, signal, PLATFORM_ID, computed } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environment/environment';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-department-management',
  standalone: true,
  imports: [CommonModule, FormsModule, GlassCardComponent],
  templateUrl: './departments.component.html'
})
export class DepartmentManagementComponent implements OnInit {
  http = inject(HttpClient);
  platformId = inject(PLATFORM_ID);
  departments = signal<any[]>([]);
  view = signal<'list' | 'form'>('list');
  isEditing = signal(false);
  isSaving = signal(false);
  currentDept: any = { name: '', managerId: null };
  authService = inject(AuthService);
  isSuperAdmin = computed(() => this.authService.getUserRole() === 'SUPER_ADMIN');
  


  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.fetchDepartments();
    }
  }

  fetchDepartments() {
    this.http.get<any[]>(`${environment.apiUrl}/admin/departments`).subscribe(data => {
      this.departments.set(data);
    });
  }

  openAddForm() {
    this.currentDept = { name: '', managerId: null };
    this.isEditing.set(false);
    this.isSaving.set(false);
    this.view.set('form');
  }

  editDepartment(dept: any) {
    this.currentDept = { ...dept };
    this.isEditing.set(true);
    this.isSaving.set(false);
    this.view.set('form');
  }

  saveDepartment() {
    if (this.isSaving()) return;
    this.isSaving.set(true);

    const request = this.isEditing()
      ? this.http.put(`${environment.apiUrl}/admin/departments/${this.currentDept.id}`, this.currentDept)
      : this.http.post(`${environment.apiUrl}/admin/departments`, this.currentDept);

    request.subscribe({
      next: () => {
        this.fetchDepartments();
        this.view.set('list');
        this.isSaving.set(false);
        this.currentDept = { name: '', managerId: null };
      },
      error: (err) => {
        console.error('Failed to save department', err);
        alert(err.error?.message || 'Failed to save department. Check if name already exists.');
        this.isSaving.set(false);
      }
    });
  }
}
