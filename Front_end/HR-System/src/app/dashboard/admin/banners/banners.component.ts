import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, SystemBanner, User } from '../../../services/service-request.service';
import { environment } from '../../../environment/environment';

@Component({
  selector: 'app-banners',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, GlassCardComponent],
  templateUrl: './banners.component.html'
})
export class BannersAdminComponent implements OnInit {
  fb = inject(FormBuilder);
  requestService = inject(ServiceRequestService);
  apiUrl = environment.apiUrl;

  banners = signal<SystemBanner[]>([]);
  isLoading = signal(false);
  isSubmitting = signal(false);
  editingBanner = signal<SystemBanner | null>(null);

  // ── Audience targeting ──────────────────────────────────────────────────────
  targetAudience = signal<'ALL' | 'INDIVIDUAL'>('ALL');

  // ── User selection (mirrors create-request pattern) ─────────────────────────
  allUsers = signal<User[]>([]);
  isLoadingUsers = signal(false);
  selectedUserIds = signal<number[]>([]);
  userSearch = signal('');
  isUserLookupOpen = signal(false);
  userLoadError = signal('');

  selectedUsers = computed(() => {
    const ids = new Set(this.selectedUserIds());
    return this.allUsers().filter(u => ids.has(u.id));
  });

  filteredUsers = computed(() => {
    const search = this.userSearch().trim().toLowerCase();
    return this.allUsers()
      .filter(u => !this.selectedUserIds().includes(u.id))
      .filter(u => {
        if (!search) return true;
        return [u.name, u.email, u.role, u.positionDescription, u.department]
          .some(v => String(v || '').toLowerCase().includes(search));
      })
      .slice(0, 12);
  });

  // ── Form ────────────────────────────────────────────────────────────────────
  bannerForm = this.fb.group({
    title: ['', Validators.required],
    message: ['', Validators.required],
    isActive: [true]
  });

  rolePriority: Record<string, number> = {
    SUPER_ADMIN: 1,
    ADMINISTRATOR: 2,
    ADMINISTRATION_ASSISTANT: 3,
    DEPARTMENT_MANAGER: 4,
    EMPLOYEE: 5
  };

  ngOnInit() {
    this.loadBanners();
    this.loadUsers();
  }

  loadBanners() {
    this.isLoading.set(true);
    this.requestService.getAllBanners().subscribe({
      next: (data) => { this.banners.set(data || []); this.isLoading.set(false); },
      error: (err) => { console.error('Failed to load banners', err); this.isLoading.set(false); }
    });
  }

  loadUsers() {
    this.isLoadingUsers.set(true);
    this.requestService.getAllUsers().subscribe({
      // next: (users) => { this.allUsers.set(users || []); this.isLoadingUsers.set(false); },
      // error: (err) => { console.error('Failed to load users', err); this.isLoadingUsers.set(false); }


        next: users => {

      const sortedUsers = [...(users || [])].sort((a, b) => {
        const priorityA = this.rolePriority[a.role] ?? 999;
        const priorityB = this.rolePriority[b.role] ?? 999;

        return priorityA - priorityB;
      });

      this.allUsers.set(sortedUsers);
      this.isLoadingUsers.set(false);
    },
    error: err => {
      console.error('Failed to load assignees', err);
      this.allUsers.set([]);
      this.userLoadError.set('Could not load assignees. Please refresh or try again.');
      this.isLoadingUsers.set(false);
    }
        });
  }

  // ── Audience helpers ────────────────────────────────────────────────────────
  setAudience(audience: 'ALL' | 'INDIVIDUAL') {
    this.targetAudience.set(audience);
    if (audience === 'ALL') {
      this.selectedUserIds.set([]);
      this.isUserLookupOpen.set(false);
    }
  }

  // ── User selection helpers ──────────────────────────────────────────────────
  toggleUser(userId: number) {
    const current = this.selectedUserIds();
    const next = current.includes(userId)
      ? current.filter(id => id !== userId)
      : [...current, userId];
    this.selectedUserIds.set(next);
    this.userSearch.set('');
  }

  removeUser(userId: number) {
    this.selectedUserIds.update(ids => ids.filter(id => id !== userId));
  }

  toggleUserLookup() {
    this.isUserLookupOpen.update(v => !v);
  }

  // ── Edit ────────────────────────────────────────────────────────────────────
  editBanner(banner: SystemBanner) {
    this.editingBanner.set(banner);
    this.bannerForm.patchValue({
      title: banner.title,
      message: banner.message,
      isActive: banner.isActive
    });
    const audience = banner.targetAudience ?? 'ALL';
    this.targetAudience.set(audience);
    this.selectedUserIds.set(banner.targetUserIds ?? []);
  }

  cancelEdit() {
    this.editingBanner.set(null);
    this.bannerForm.reset({ isActive: true });
    this.targetAudience.set('ALL');
    this.selectedUserIds.set([]);
    this.isUserLookupOpen.set(false);
    this.userSearch.set('');
  }

  // ── Submit ──────────────────────────────────────────────────────────────────
  onSubmit() {
    if (this.bannerForm.invalid) return;
    if (this.targetAudience() === 'INDIVIDUAL' && this.selectedUserIds().length === 0) return;

    this.isSubmitting.set(true);
    const formValue = this.bannerForm.value;
    const bannerData: Partial<SystemBanner> = {
      title: formValue.title || '',
      message: formValue.message || '',
      isActive: formValue.isActive ?? true,
      targetAudience: this.targetAudience(),
      targetUserIds: this.targetAudience() === 'INDIVIDUAL' ? this.selectedUserIds() : []
    };

    const currentEdit = this.editingBanner();
    const obs = currentEdit
      ? this.requestService.updateBanner(currentEdit.id, bannerData)
      : this.requestService.createBanner(bannerData);

    obs.subscribe({
      next: () => { this.loadBanners(); this.cancelEdit(); this.isSubmitting.set(false); },
      error: (err) => { console.error('Failed to save banner', err); this.isSubmitting.set(false); }
    });
  }

  deleteBanner(id: number) {
    if (confirm('Are you sure you want to delete this banner?')) {
      this.requestService.deleteBanner(id).subscribe({
        next: () => this.loadBanners(),
        error: (err) => console.error('Failed to delete banner', err)
      });
    }
  }

  toggleActive(banner: SystemBanner) {
    this.requestService.updateBanner(banner.id, { ...banner, isActive: !banner.isActive }).subscribe({
      next: () => this.loadBanners(),
      error: (err) => console.error('Failed to toggle banner status', err)
    });
  }
}
