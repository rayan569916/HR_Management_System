import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { PushNotificationService } from '../../services/push-notification.service';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule],
  templateUrl: './overview.html',
  styleUrl: './overview.css',
})
export class Overview implements OnInit {
  authService = inject(AuthService);
  pushNotificationService = inject(PushNotificationService);
  platformId = inject(PLATFORM_ID);
  
  notificationCount = signal(0);
  
  // State for desktop sidebar
  isSidebarOpen = signal(true);
  
  // State for mobile profile dropdown
  isProfileOpen = signal(false);

  // Real role and email from AuthService
  userRole: string | null = null;
  userEmail: string | null = null;
  userProfile: any = null;

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.userRole = this.authService.getUserRole();
      this.userEmail = this.authService.getUserEmail();
      this.userProfile = this.authService.getUser();
      
      this.pushNotificationService.getNotifications().subscribe({
        next: (notifications) => {
          this.notificationCount.set(notifications.length);
        },
        error: (err) => console.error('Failed to load initial notification count', err)
      });
      
      console.log('Dashboard Initialized - User:', this.userEmail, 'Role:', this.userRole);
    }
  }

  getInitials() {
    const name = this.userProfile?.fullName || this.userEmail?.split('@')[0] || 'U';
    if (name.includes(' ')) {
      const parts = name.split(' ');
      if (parts.length > 1) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      }
    }
    return name.substring(0, 2).toUpperCase();
  }

  toggleSidebar() {
    this.isSidebarOpen.update(v => !v);
  }
  
  toggleProfile() {
    this.isProfileOpen.update(v => !v);
  }

  logout() {
    this.authService.logout();
  }
}
