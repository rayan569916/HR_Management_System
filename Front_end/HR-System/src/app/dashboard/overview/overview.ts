import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule],
  templateUrl: './overview.html',
  styleUrl: './overview.css',
})
export class Overview implements OnInit {
  authService = inject(AuthService);
  platformId = inject(PLATFORM_ID);
  
  // State for desktop sidebar
  isSidebarOpen = signal(true);
  
  // State for mobile profile dropdown
  isProfileOpen = signal(false);

  // Real role and email from AuthService
  userRole: string | null = null;
  userEmail: string | null = null;

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.userRole = this.authService.getUserRole();
      this.userEmail = this.authService.getUserEmail();
      console.log('Dashboard Initialized - User:', this.userEmail, 'Role:', this.userRole);
    }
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
