import { Component, HostListener, Inject, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterModule} from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { PayrollService } from '../../services/payroll.service';
import { environment } from '../../environment/environment';
import { PushNotificationService } from '../../services/push-notification.service';


@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, RouterModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit{
  router = inject(Router);
  authService = inject(AuthService);
  payrollService = inject(PayrollService);
  pushNotificationService = inject(PushNotificationService);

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
  notificationCount = signal(0);

constructor(
  @Inject(PLATFORM_ID) private platformId: Object
) {}


navItems = [
    {
      label: 'Applicants',
      route: 'management/applicants',
      icon: 'applicants'
    },
    // {
    //   label: 'Folders',
    //   route: 'management/folders',
    //   icon: 'folders'
    // },
    {
      label: 'Lookup',
      route: 'management/lookup',
      icon: 'lookup'
    }
  ];

  ngOnInit() {
    this.userFullName.set(this.authService.getUserFullName() || 'Employee');
    const stored = isPlatformBrowser(this.platformId) ? localStorage.getItem('loginTimestamp') : null;
    this.avatarTimestamp = stored ? parseInt(stored) : Date.now();
    this.userRole    = this.authService.getUserRole();
    this.userEmail   = this.authService.getUserEmail();
    this.userProfile = this.authService.getUser();

      this.pushNotificationService.getNotifications().subscribe({
        next: (notifications) => {
          this.notificationCount.set(notifications.length);
        },
        error: (err) => console.error('Failed to load initial notification count', err)
      });
  }

  toggleProfile() {
    this.isProfileOpen.update(v => !v);
  }

  logout() { this.authService.logout(); }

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
}
