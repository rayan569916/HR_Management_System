import { Component, OnInit, inject, signal, PLATFORM_ID, HostListener, ElementRef } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { PushNotificationService } from '../../services/push-notification.service';
import { Router } from '@angular/router';
import { environment } from '../../environment/environment';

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
  elementRef = inject(ElementRef);
  router = inject(Router);
  apiUrl = environment.apiUrl;
  notificationCount = signal(0);
  
  // State for desktop sidebar
  isSidebarOpen = signal(true);
  
  // State for mobile profile dropdown
  isProfileOpen = signal(false);

  // Real role and email from AuthService
  userRole: string | null = null;
  userEmail: string | null = null;
  userProfile: any = null;
  avatarTimestamp: number = Date.now();

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      // Use the per-login timestamp as cache buster for the avatar image so that
      // switching users never shows the previous user's cached avatar.
      const stored = localStorage.getItem('loginTimestamp');
      this.avatarTimestamp = stored ? parseInt(stored) : Date.now();

      this.userRole = this.authService.getUserRole();
      this.userEmail = this.authService.getUserEmail();

      // Load fresh user profile from localStorage (written by fetchAndSaveUser on login)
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

  getAvatarUrl(userId: string | number | null | undefined) {
    if (!userId) return null;
    return `${this.apiUrl}/users/${userId}/avatar?t=${this.avatarTimestamp}`;
  }

  toggleSidebar() {
    this.isSidebarOpen.update(v => !v);
  }
  
  toggleProfile() {
    this.isProfileOpen.update(v => !v);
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

  logout() {
    this.authService.logout();
  }
}
