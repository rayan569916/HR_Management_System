import { Component, HostListener, inject, PLATFORM_ID, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { isPlatformBrowser } from '@angular/common';
import { environment } from '../../environment/environment';
import { Router } from '@angular/router';

@Component({
  selector: 'app-overview',
  imports: [RouterOutlet],
  templateUrl: './overview.html',
  styleUrl: './overview.css',
})
export class Overview {

  authService = inject(AuthService);

  // Real role and email from AuthService
  userRole: string | null = null;
  userEmail: string | null = null;
  userProfile: any = null;
  isSidebarOpen = signal(false);

  platformId = inject(PLATFORM_ID);
  router = inject(Router);
  apiUrl = environment.apiUrl;

  // State for mobile profile dropdown
  isProfileOpen = signal(false);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.userRole = this.authService.getUserRole();
      this.userEmail = this.authService.getUserEmail();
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
