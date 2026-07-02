import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, HostListener, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { environment } from '../../environment/environment';

@Component({
  selector: 'app-overview',
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './overview.html',
  styleUrl: './overview.css',
})
export class Overview implements OnInit {

  authService = inject(AuthService);

  // Real role and email from AuthService
  userRole: string | null = null;
  userEmail: string | null = null;
  userProfile: any = null;
  avatarTimestamp: number = Date.now();
  isSidebarOpen = signal(true);

  platformId = inject(PLATFORM_ID);
  router = inject(Router);
  apiUrl = environment.apiUrl;

  // State for mobile profile dropdown
  isProfileOpen = signal(false);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      // Use the per-login timestamp as cache buster so switching users
      // never shows the previous user's cached avatar.
      const stored = localStorage.getItem('loginTimestamp');
      this.avatarTimestamp = stored ? parseInt(stored) : Date.now();

      this.userRole = this.authService.getUserRole();
      this.userEmail = this.authService.getUserEmail();
      // Reload fresh profile from localStorage (written at login time)
      this.userProfile = this.authService.getUser();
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
    if (!userId) {
      return null;
    }

    return `${this.apiUrl}/users/${userId}/avatar?t=${this.avatarTimestamp}`;
  }

  logout() {
    this.authService.logout();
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

  toggleSidebar() {
    this.isSidebarOpen.update(v => !v);
  }
}
