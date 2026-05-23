import { Component, OnInit, inject, signal, PLATFORM_ID, computed } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environment/environment';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [CommonModule, FormsModule, GlassCardComponent, StatusBadgeComponent],
  templateUrl: './users.component.html'
})
export class UserManagementComponent implements OnInit {
  http = inject(HttpClient);
  platformId = inject(PLATFORM_ID);
  
  rawUsers = signal<any[]>([]);
  departments = signal<any[]>([]);
  
  users = computed(() => {
    const usersList = this.rawUsers();
    const depts = this.departments();
    return usersList.map(user => ({
      ...user,
      department: depts.find((d: any) => d.id === user.departmentId)
    }));
  });

  view = signal<'list' | 'form' | 'tasks'>('list');
  isEditing = signal(false);
  isSaving = signal(false);
  previewImage: string | null = null;
  
  selectedUserForTasks = signal<any>(null);
  selectedUserTasks = signal<any[]>([]);
  
  currentUser: any = {
    email: '',
    fullName: '',
    password: '',
    role: 'EMPLOYEE',
    departmentId: null,
    profilePicture: null,
    positionDescription: ''
  };

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.fetchUsers();
      this.fetchDepartments();
    }
  }

  fetchUsers() {
    this.http.get<any[]>(`${environment.apiUrl}/admin/users`).subscribe(data => {
      this.rawUsers.set(data);
    });
  }

  fetchDepartments() {
    this.http.get<any[]>(`${environment.apiUrl}/admin/departments`).subscribe(data => {
      this.departments.set(data);
    });
  }

  openAddForm() {
    this.currentUser = { email: '', fullName: '', password: '', role: 'EMPLOYEE', departmentId: null, profilePicture: null };
    this.previewImage = null;
    this.isEditing.set(false);
    this.isSaving.set(false);
    this.view.set('form');
  }

  editUser(user: any) {
    this.currentUser = { ...user, departmentId: user.department?.id };
    this.previewImage = user.profilePicture ? 'data:image/webp;base64,' + user.profilePicture : null;
    this.isEditing.set(true);
    this.view.set('form');
  }

  viewTasks(user: any) {
    this.selectedUserForTasks.set(user);
    this.view.set('tasks');
    this.http.get<any[]>(`${environment.apiUrl}/requests/tasks/user/${user.id}`).subscribe({
      next: (tasks) => this.selectedUserTasks.set(tasks),
      error: (err) => console.error('Failed to fetch tasks', err)
    });
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.convertToWebP(file).then(webpBase64 => {
        this.previewImage = 'data:image/webp;base64,' + webpBase64;
        this.currentUser.profilePicture = webpBase64;
      });
    }
  }

  private convertToWebP(file: File): Promise<string> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d')!;
          // Resize to reasonable size
          const MAX_WIDTH = 400;
          const scale = MAX_WIDTH / img.width;
          canvas.width = MAX_WIDTH;
          canvas.height = img.height * scale;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          // Convert to WebP Lossy
          const dataUrl = canvas.toDataURL('image/webp', 0.7);
          resolve(dataUrl.split(',')[1]);
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  saveUser() {
    if (this.isSaving()) return;
    this.isSaving.set(true);

    const request = this.isEditing() 
      ? this.http.put(`${environment.apiUrl}/admin/users/${this.currentUser.id}`, this.currentUser)
      : this.http.post(`${environment.apiUrl}/admin/users`, this.currentUser);

    request.subscribe({
      next: () => {
        this.fetchUsers();
        this.view.set('list');
        this.isSaving.set(false);
      },
      error: (err) => {
        console.error('Failed to save user', err);
        alert(err.error?.message || 'Failed to save user. Check if email already exists.');
        this.isSaving.set(false);
      }
    });
  }
}
