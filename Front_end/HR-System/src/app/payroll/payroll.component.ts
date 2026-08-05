import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { PayrollService } from '../services/payroll.service';
import { environment } from '../environment/environment';
import { GlassCardComponent } from '../shared/components/glass-card/glass-card.component';
  import { isPlatformBrowser } from '@angular/common';
import { Inject, PLATFORM_ID } from '@angular/core';

interface NavEntry { route: string; label: string; icon: string; managerOnly: boolean; reportOnly?: boolean }

@Component({
  selector: 'app-payroll',
  standalone: true,
  imports: [CommonModule, RouterModule, GlassCardComponent],
  templateUrl: './payroll.component.html',
  styleUrl: './payroll.component.css'
})
export class PayrollComponent implements OnInit {
  router      = inject(Router);
  authService = inject(AuthService);
  payrollService = inject(PayrollService);

  isProfileOpen = signal(false);
  apiUrl = environment.apiUrl;

  userProfile: any = null;
  userRole: string | null = null;
  userEmail: string | null = null;
  avatarTimestamp: number = Date.now();
  userFullName = signal('Employee');

  permissions = signal<string[]>([]);
  isLoading = signal(true);
  errorMessage = signal('');

  readonly allNavItems: NavEntry[] = [
    { route: 'overview',    label: 'My Payroll',  icon: 'wallet',   managerOnly: false },
    { route: 'employees',   label: 'Employees',   icon: 'users',    managerOnly: true  },
    { route: 'operations',  label: 'Operations',  icon: 'cog',      managerOnly: true  },
    { route: 'reports',     label: 'Reports',     icon: 'chart',    managerOnly: true, reportOnly: true }
  ];

  get visibleNavItems(): NavEntry[] {
    return this.allNavItems.filter(item => {
      if (item.reportOnly) return this.canViewReports();
      if (item.managerOnly) return this.canManagePayroll();
      return true;
    });
  }



constructor(
  @Inject(PLATFORM_ID) private platformId: Object
) {}

  canViewReports() {
    return this.permissions().includes('PAYROLL_REPORT_VIEW') || this.permissions().includes('PAYROLL_MANAGER');
  }

  canManagePayroll() {
    return this.permissions().includes('PAYROLL_MANAGER');
  }

  get activeRoute(): string {
    const segments = this.router.url.split('/');
    return segments[segments.length - 1] || 'overview';
  }

  navigate(route: string) {
    this.router.navigate(['/payroll', route]);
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

  ngOnInit() {
    this.userFullName.set(this.authService.getUserFullName() || 'Employee');
    const stored = isPlatformBrowser(this.platformId) ? localStorage.getItem('loginTimestamp') : null;
    this.avatarTimestamp = stored ? parseInt(stored) : Date.now();
    this.userRole    = this.authService.getUserRole();
    this.userEmail   = this.authService.getUserEmail();
    this.userProfile = this.authService.getUser();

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

  getAvatarUrl(userId: string | number | null | undefined): string | null {
    if (!userId) return null;
    return `${this.apiUrl}/users/${userId}/avatar?t=${this.avatarTimestamp}`;
  }

  getInitials(): string {
    const name = this.userProfile?.fullName || this.userFullName() || 'U';
    if (name.includes(' ')) {
      const parts = name.split(' ');
      if (parts.length > 1) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  }
}
