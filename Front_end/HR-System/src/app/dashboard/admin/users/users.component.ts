import { Component, OnInit, inject, signal, PLATFORM_ID, computed } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environment/environment';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { AuthService } from '../../../services/auth.service';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, GlassCardComponent, StatusBadgeComponent],
  templateUrl: './users.component.html'
})
export class UserManagementComponent implements OnInit {
  http = inject(HttpClient);
  platformId = inject(PLATFORM_ID);
  authService = inject(AuthService);
  apiUrl = environment.apiUrl;
  
  rawUsers = signal<any[]>([]);
  rawDeletedUsers = signal<any[]>([]);
  departments = signal<any[]>([]);
  isLoading = signal<boolean>(false);

  // Filters
  roleFilter = signal<string>('');
  departmentFilter = signal<string>('');   // holds department ID as string

  // Pagination
  currentPage = signal<number>(0);
  totalPages = signal<number>(0);
  totalElements = signal<number>(0);
  pageSize = 100;

  // Expose users() directly from rawUsers (already paginated from API)
  users = computed(() => {
    const usersList = this.rawUsers() || [];
    const depts = this.departments() || [];
    return usersList.map(user => ({
      ...user,
      department: depts.find((d: any) => d.id === user.departmentId)
    }));
  });

  binUsers = computed(() => {
    const usersList = this.rawDeletedUsers();
    const depts = this.departments();
    return usersList.map(user => ({
      ...user,
      department: depts.find((d: any) => d.id === user.departmentId)
    }));
  });

  view = signal<'list' | 'profile' | 'form' | 'tasks' | 'bin'>('list');
  isEditing = signal(false);
  isSaving = signal(false);
  isBinLoading = signal(false);
  previewImage: string | null = null;
  isSuperAdmin = computed(() => this.authService.getUserRole() === 'SUPER_ADMIN');
  
  selectedUserForTasks = signal<any>(null);
  selectedUserTasks = signal<any[]>([]);
  selectedUser = signal<any>(null);
  
  currentUser: any = {
    email: '',
    fullName: '',
    name: '',
    password: '',
    role: 'EMPLOYEE',
    departmentId: null,
    profilePicture: null,
    positionDescription: '',
    primaryNumber: '',
    secondaryNumber: '',
    qrCodeData: '',
  };

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.fetchDepartments();
      this.fetchUsers();
    }
  }

  fetchUsers() {
    this.isLoading.set(true);
    const params: any = { page: this.currentPage(), size: this.pageSize };
    if (this.roleFilter()) params.roleFilter = this.roleFilter();
    if (this.departmentFilter()) params.departmentId = this.departmentFilter();

    this.http.get<any>(`${environment.apiUrl}/admin/users`, { params }).subscribe({
      next: (data) => {
        // Fallback in case backend is returning flat array (not restarted yet)
        if (Array.isArray(data)) {
          this.rawUsers.set(data);
          this.totalPages.set(1);
          this.totalElements.set(data.length);
        } else {
          this.rawUsers.set(data.content || []);
          this.totalPages.set(data.totalPages || 0);
          this.totalElements.set(data.totalElements || 0);
        }
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load users', err);
        this.isLoading.set(false);
      }
    });
  }

  fetchDeletedUsers() {
    this.isBinLoading.set(true);
    this.http.get<any[]>(`${environment.apiUrl}/admin/users-bin`).subscribe({
      next: data => {
        this.rawDeletedUsers.set(data);
        this.isBinLoading.set(false);
      },
      error: err => {
        console.error('Failed to fetch user bin', err);
        this.isBinLoading.set(false);
      }
    });
  }

  fetchDepartments() {
    this.http.get<any[]>(`${environment.apiUrl}/admin/departments`).subscribe(data => {
      this.departments.set(data);
    });
  }

  onFilterChange() {
    this.currentPage.set(0);
    this.fetchUsers();
  }

  nextPage() {
    if (this.currentPage() < this.totalPages() - 1) {
      this.currentPage.update(p => p + 1);
      this.fetchUsers();
    }
  }

  previousPage() {
    if (this.currentPage() > 0) {
      this.currentPage.update(p => p - 1);
      this.fetchUsers();
    }
  }

  clearFilters() {
    this.roleFilter.set('');
    this.departmentFilter.set('');
    this.currentPage.set(0);
    this.fetchUsers();
  }

  openAddForm() {
    this.currentUser = { email: '', fullName: '', name: '', password: '', role: 'EMPLOYEE', departmentId: null, profilePicture: null };
    this.previewImage = null;
    this.isEditing.set(false);
    this.isSaving.set(false);
    this.view.set('form');
  }

  openBin() {
    this.fetchDeletedUsers();
    this.view.set('bin');
  }

  openProfile(user: any) {
    this.selectedUser.set(user);
    this.view.set('profile');
  }

  editUser(user: any) {
    this.currentUser = { ...user, departmentId: user.department?.id, password: '', profilePicture: null };
    this.previewImage = this.apiUrl + '/users/' + user.id + '/avatar?' + new Date().getTime();
    this.isEditing.set(true);
    this.view.set('form');
  }

  viewTasks(user: any) {
    this.selectedUser.set(user);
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

    if(this.currentUser.primaryNumber){
      this.currentUser.qrCodeData = `https://wa.me/${this.currentUser.primaryNumber}?text=${encodeURIComponent('Hi')}`;
    }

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

  moveToBin(user: any) {
    if (!this.isSuperAdmin()) return;
    const displayName = user.fullName || user.email;
    if (!confirm(`Move ${displayName} to the bin? This user will not be able to access the application.`)) {
      return;
    }

    this.http.patch(`${environment.apiUrl}/admin/users/${user.id}/bin`, {}).subscribe({
      next: () => {
        this.fetchUsers();
        this.fetchDeletedUsers();
        if (this.selectedUser()?.id === user.id) {
          this.selectedUser.set(null);
          this.view.set('list');
        }
      },
      error: (err) => {
        console.error('Failed to move user to bin', err);
        alert(err.error?.message || 'Failed to move user to bin.');
      }
    });
  }

  restoreUser(user: any) {
    if (!this.isSuperAdmin()) return;
    this.http.post(`${environment.apiUrl}/admin/users/${user.id}/restore`, {}).subscribe({
      next: () => {
        this.fetchUsers();
        this.fetchDeletedUsers();
      },
      error: (err) => {
        console.error('Failed to restore user', err);
        alert(err.error?.message || 'Failed to restore user.');
      }
    });
  }

  deleteUserPermanently(user: any) {
    if (!this.isSuperAdmin()) return;
    const displayName = user.fullName || user.email;
    const confirmed = confirm(
      `⚠️ PERMANENT DELETE\n\nYou are about to permanently delete "${displayName}".\n\nThis will erase:\n• The user account\n• All service requests they created\n• All their push notification subscriptions\n• All associated comments, attachments and history\n\nThis action CANNOT be undone. Type OK to confirm.`
    );
    if (!confirmed) return;

    this.http.delete(`${environment.apiUrl}/admin/users/${user.id}/permanent`).subscribe({
      next: () => {
        this.fetchDeletedUsers();
        this.fetchUsers();
      },
      error: (err) => {
        console.error('Failed to permanently delete user', err);
        alert(err.error?.message || 'Failed to permanently delete user.');
      }
    });
  }
}
