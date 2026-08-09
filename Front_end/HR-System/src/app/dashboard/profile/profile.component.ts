import { Component, OnInit, inject, signal, PLATFORM_ID, ChangeDetectorRef, HostListener } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environment/environment';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { AuthService } from '../../services/auth.service';
import { QRCodeComponent } from 'angularx-qrcode';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, GlassCardComponent, QRCodeComponent],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']

})
export class ProfileComponent implements OnInit {
  authService = inject(AuthService);
  http = inject(HttpClient);
  platformId = inject(PLATFORM_ID);
  cdr = inject(ChangeDetectorRef);
  router = inject(Router);
  apiUrl = environment.apiUrl;

  isEditing = signal(false);
  isSaving = signal(false);
  isExpanded = signal(false);
    isProfileOpen = signal(false);
  userEmail: string | null = null;
  userProfile: any = null;



  currentUser: any = {
    email: '',
    fullName: '',
    role: '',
    profilePicture: null
  };

  editUser: any = {
    email: '',
    fullName: '',
    password: '',
    primaryNumber: '',
    secondaryNumber: '',
    profilePicture: null
  };

  previewImage: string | null = null;
  imageError: boolean = false;
  avatarTimestamp: number = Date.now();  // updated on init from loginTimestamp

  mobileSection: 'edit' | 'profile' | 'reports' = 'profile';

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      // Use the per-login timestamp as a universal cache buster for the avatar.
      // This changes every time the user logs in, preventing cross-user image caching.
      const stored = localStorage.getItem('loginTimestamp');
      this.avatarTimestamp = stored ? parseInt(stored) : Date.now();
      this.userEmail = this.authService.getUserEmail();
      // Load fresh user profile from localStorage (written by fetchAndSaveUser on login)
      this.userProfile = this.authService.getUser();


      // Wipe any stale in-memory state before the fresh API call to prevent
      // the previous user's data from flashing on screen.
      this.currentUser = { email: '', fullName: '', role: '', profilePicture: null };
      this.previewImage = null;
      this.imageError = false;

      // Fetch fresh profile from backend
      this.fetchProfile();
    }
  }

  fetchProfile() {
    this.http.get<any>(`${environment.apiUrl}/users/me`).subscribe({
      next: (user) => {
        this.currentUser = user;
        this.imageError = false;
        this.avatarTimestamp = Date.now();
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Failed to fetch user profile', err)
    });
  }

  getInitials() {
    const name = this.currentUser.fullName || this.currentUser.email.split('@')[0] || 'User';
    if (name.includes(' ')) {
      const parts = name.split(' ');
      if (parts.length > 1) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      }
    }
    return name.substring(0, 2).toUpperCase();
  }


  openEditForm() {
    this.editUser = {
      email: this.currentUser.email || '',
      fullName: this.currentUser.fullName || '',
      password: '',
      primaryNumber: this.currentUser.primaryNumber || '',
      secondaryNumber: this.currentUser.secondaryNumber || ''
    };
    this.previewImage = this.currentUser.id ? this.apiUrl + '/users/' + this.currentUser.id + '/avatar?t=' + this.avatarTimestamp : null;
    this.isEditing.set(true);
    this.mobileSection = 'edit';          // ← added
  }

  cancelEdit() {
    this.isEditing.set(false);
    this.previewImage = null;
    this.mobileSection = 'profile';       // ← added
  }

  showSection(section: 'edit' | 'profile' | 'reports') {
    switch (section) {
      case 'edit':
        this.openEditForm();              // now also sets mobileSection = 'edit'
        break;
      case 'profile':
        this.cancelEdit();                // now also sets mobileSection = 'profile'
        break;
      case 'reports':
        this.mobileSection = 'reports';
        this.isEditing.set(false);
        this.router.navigate(['/dashboard/reports/user/my']);
        break;
    }
    this.cdr.detectChanges();
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.convertToWebP(file).then(webpBase64 => {
        this.previewImage = 'data:image/webp;base64,' + webpBase64;
        this.editUser.profilePicture = webpBase64;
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

  saveProfile() {
    if (this.isSaving()) return;
    this.isSaving.set(true);

    if (this.editUser.primaryNumber) {
      this.editUser.qrCodeData = `https://wa.me/${this.editUser.primaryNumber}?text=${encodeURIComponent('Hi')}`;
    }

    this.http.put(`${environment.apiUrl}/users/profile`, this.editUser).subscribe({
      next: (user: any) => {
        this.currentUser = { ...user };
        this.isSaving.set(false);
        this.isEditing.set(false);
        this.previewImage = null;
        this.avatarTimestamp = Date.now();
        this.mobileSection = 'profile';       // ← added
        this.fetchProfile();

        if (!user.fullName && user.email) {
          this.currentUser.fullName = user.email.split('@')[0];
        }
      },
      error: (err) => {
        console.error('Failed to update profile', err);
        alert(err.error?.message || 'Failed to update profile.');
        this.isSaving.set(false);
      }
    });
  }
  getAvatarUrl(userId: string | number | null | undefined) {
    if (!userId) return null;
    return `${this.apiUrl}/users/${userId}/avatar?t=${this.avatarTimestamp}`;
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

  toggleExpand() {
    this.isExpanded.set(!this.isExpanded());
  }

  logout() {
    this.authService.logout();
  }
}
