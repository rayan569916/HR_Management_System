import { Component, HostListener, Inject, inject, PLATFORM_ID, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { PayrollService } from '../../services/payroll.service';
import { RouterModule, Router } from '@angular/router';
import { environment } from '../../environment/environment';
import { isPlatformBrowser } from '@angular/common';

interface NavEntry { route: string; label: string; icon: string; managerOnly: boolean; reportOnly?: boolean }


@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})
export class Admin {
  router      = inject(Router);
  authService = inject(AuthService);
  isProfileOpen = signal(false);
  permissions = signal<string[]>([]);
  userProfile: any = null;
  userRole: string | null = null;
  userEmail: string | null = null;
  payrollService = inject(PayrollService);
  userFullName = signal('Employee');
  isLoading = signal(true);
  errorMessage = signal('');

  apiUrl = environment.apiUrl;
  avatarTimestamp: number = Date.now();

  readonly allNavItems: NavEntry[] = [
    { route: 'users', label: 'Users', icon: 'users', managerOnly: false },
    { route: 'departments', label: 'departments', icon: 'departments', managerOnly: true },
    { route: 'banners', label: 'banners', icon: 'banners', managerOnly: true, reportOnly: true }
  ];

  constructor(@Inject(PLATFORM_ID) private platformId: Object) { }

  ngOnInit(): void {
    this.userRole = this.authService.getUserRole();
    this.userEmail = this.authService.getUserEmail();
    this.userProfile = this.authService.getUser();
    const stored = isPlatformBrowser(this.platformId) ? localStorage.getItem('loginTimestamp') : null;

    this.avatarTimestamp = stored ? parseInt(stored) : Date.now();
    this.payrollService.getMyPermissions().subscribe({
      next: (res) => {
        this.permissions.set(res.permissions || []);
        if (res.employeeName) this.userFullName.set(res.employeeName);
        this.isLoading.set(false);
      },
      error: () => {
        this.errorMessage.set('Payroll permissions could not be loaded.');
        this.isLoading.set(false);
      }
    });
  }

  toggleProfile() {
    this.isProfileOpen.update(v => !v);
  }

  logout() { this.authService.logout(); }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (this.isProfileOpen()) {
      const target = event.target as HTMLElement;
      // If the click is not inside the profile section
      if (!target.closest('.profile-dropdown-container')) {
        this.isProfileOpen.set(false);
      }
    }
  }
  getInitials(): string {
    const name = this.userProfile?.fullName || this.userFullName() || 'U';
    if (name.includes(' ')) {
      const parts = name.split(' ');
      if (parts.length > 1) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  }
  getAvatarUrl(userId: string | number | null | undefined): string | null {
    if (!userId) return null;
    return `${this.apiUrl}/users/${userId}/avatar?t=${this.avatarTimestamp}`;
  }

  get activeRoute(): string {
    const segments = this.router.url.split('/');
    return segments[segments.length - 1] || 'overview';
  }
  navigate(route: string) {
    this.router.navigate(['/user-management', route]);
  }
}
