import { Component, OnInit, OnDestroy, inject, PLATFORM_ID, ChangeDetectorRef, signal, HostListener } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { GlassCardComponent } from '../shared/components/glass-card/glass-card.component';
import { AuthService } from '../services/auth.service';
import { PayrollService } from '../services/payroll.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../environment/environment';
import { AgreementTemplate } from '../agreements/admin/create/create';
import { FormsModule } from '@angular/forms';
import { QRCodeComponent } from 'angularx-qrcode';

@Component({
  selector: 'app-portal',
  standalone: true,
  imports: [CommonModule, QRCodeComponent, FormsModule, GlassCardComponent, RouterLink],
  templateUrl: './portal.component.html',
  styleUrl: './portal.component.css'
})
export class PortalComponent implements OnInit, OnDestroy {
  router = inject(Router);
  platformId = inject(PLATFORM_ID);
  authService = inject(AuthService);
  payrollService = inject(PayrollService);
  cdr = inject(ChangeDetectorRef);
  http = inject(HttpClient);
  apiUrl = environment.apiUrl;
  accessibleAgreementIds: Set<number> = new Set();
  errorMessage = '';
  creatingTemplateId: number | null = null;
  // readonly myPermissions = toSignal(
  //   this.payrollService.getMyPermissions(),
  //   {
  //     initialValue: {
  //       userId: 0,
  //       employeeName: '',
  //       email: '',
  //       permissions: []
  //     }
  //   }
  // );

  backgroundImages = [
    '/icons/1.png',
    '/icons/2.png',
    '/icons/3.png',
    '/icons/4.png',
    '/icons/5.png'
  ];

  currentBgIndex = 0;
  private rotationInterval: any;

  // Touch swipe detection properties
  private touchStartX = 0;
  private touchStartY = 0;

  userFullName = '';
  userRole = '';
  canOpenPayroll = false;
  canOpenCareers = false;
  canOpenUsers = false;
  openMyDocuments = false;
  userEmail = '';

  isProfileOpen = signal(false);

  // Agreements expanded state
  isAgreementsExpanded = false;
  isLoadingTemplates = false;
  agreementsTemplates: any[] = [];

  // userRole: string | null = null;
  avatarTimestamp: number = Date.now();
  userProfile: any = null;

  showAccessDenied = false;
  accessDeniedSection = '';


  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.userFullName = this.authService.getUserFullName() || 'Employee';
      this.userRole = this.authService.getUserRole() || 'Staff';
      this.userEmail = this.authService.getUserEmail() || '';
      this.userProfile = this.authService.getUser();
      this.payrollService.getMyPermissions().subscribe({
        next: (response) => {
          this.canOpenCareers = response.permissions.includes('CAREER_MANAGEMENT') || response.permissions.includes('CAREER_MANAGEMENT');
          this.canOpenPayroll = response.permissions.includes('PAYROLL_VIEW') || response.permissions.includes('PAYROLL_MANAGER');
          this.canOpenUsers = response.permissions.includes('USER_MANAGEMENT') || response.permissions.includes('USER_MANAGEMENT');
          this.openMyDocuments = response.permissions.includes('AGREEMENT_VIEW') || response.permissions.includes('AGREEMENT_VIEW');
          this.cdr.detectChanges();
        },
        error: () => {
          this.canOpenPayroll = false;
          this.cdr.detectChanges();
        }
      });

      this.startRotationInterval();
    }

    this.updateClock();
    this.fetchProfile();
    this.clockInterval = setInterval(() => {
      this.updateClock();
    }, 1000);
  }

  ngOnDestroy(): void {
    this.stopRotationInterval();

    if (this.clockInterval) {
      clearInterval(this.clockInterval);
    }
  }

  openCareers() {
    if (this.canOpenCareers) {
      this.router.navigate(['/careers/dashboard/management/applicants'])
    } else {
      this.openRestrictedSection('Careers');
    }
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

  startRotationInterval() {
    this.stopRotationInterval();
    this.rotationInterval = setInterval(() => {
      this.nextBackground();
    }, 6000); // Shift every 6 seconds constantly
  }

  stopRotationInterval() {
    if (this.rotationInterval) {
      clearInterval(this.rotationInterval);
    }
  }

  nextBackground() {
    this.currentBgIndex = (this.currentBgIndex + 1) % this.backgroundImages.length;
    this.cdr.detectChanges();
  }

  prevBackground() {
    this.currentBgIndex = (this.currentBgIndex - 1 + this.backgroundImages.length) % this.backgroundImages.length;
    this.cdr.detectChanges();
  }

  // Touch Swipe Events
  onTouchStart(event: TouchEvent) {
    this.touchStartX = event.touches[0].clientX;
    this.touchStartY = event.touches[0].clientY;
  }

  onTouchEnd(event: TouchEvent) {
    const touchEndX = event.changedTouches[0].clientX;
    const touchEndY = event.changedTouches[0].clientY;

    const diffX = touchEndX - this.touchStartX;
    const diffY = touchEndY - this.touchStartY;

    // Horizonal swipe threshold of 50px
    if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 50) {
      this.startRotationInterval(); // Reset interval timer

      if (diffX > 0) {
        // Swipe Right -> Show Previous image
        this.prevBackground();
      } else {
        // Swipe Left -> Show Next image
        this.nextBackground();
      }
    }
  }

  navigateToDashboard() {
    this.router.navigate(['/dashboard']);
  }

  openRestrictedSection(sectionName: string): void {
    this.accessDeniedSection = sectionName;
    this.showAccessDenied = true;
  }

  closeAccessDenied(): void {
    this.showAccessDenied = false;
  }

  openUsers() {
    if (this.canOpenUsers) {
      this.router.navigate(['/user-management/users'])
    } else {
      this.openRestrictedSection('User Management');
    }
  }

  openPayroll() {
    if (this.canOpenPayroll) {
      this.router.navigate(['/payroll']);

    } else {
      this.openRestrictedSection('Payroll');
    }
  }

  openAgreements() {
    this.isAgreementsExpanded = true;
    this.isLoadingTemplates = true;

    // Load templates
    this.http.get<any[]>(`${this.apiUrl}/admin/agreements/templates`).subscribe({
      next: (data) => {
        // Build image URL explicitly from the template ID, same pattern as profile avatar
        this.agreementsTemplates = data
          .filter(t => t.active)
          .map(t => ({
            ...t,
            resolvedImageUrl: t.imageUrl ? `${this.apiUrl}/admin/agreements/templates/${t.id}/image` : null
          }));
        this.isLoadingTemplates = false;
        this.agreementAccess();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load templates', err);
        this.isLoadingTemplates = false;
        this.cdr.detectChanges();
      }
    });
  }

  agreementAccess() {
    this.http.get<number[]>(`${this.apiUrl}/agreements/agreement/access/me`).subscribe({
      next: (res) => {
        this.accessibleAgreementIds = new Set(res);
      },
      error: (err) => {
        this.accessibleAgreementIds = new Set([]);
        console.log(err);
      }
    })
  }

  closeAgreements(event: Event) {
    event.stopPropagation();
    this.isAgreementsExpanded = false;
  }

  navigateToAgreement(template: any) {
    this.createDocument(template);
  }

  navigateToAgreements() {
    if (this.openMyDocuments) {
      this.router.navigate(['/agreements'])
    } else {
      this.openRestrictedSection('Agreements');
    }
  }

  navigateToAdminDashboard() {
    if (this.userRole === 'SUPER_ADMIN') {
    this.router.navigate(['/admin-portal/permissions'])
    } else {
      this.openRestrictedSection('Admin Dashboard');
    }
  }

  groupedTemplates(): any[][] {
    const rows: any[][] = [];

    for (let i = 0; i < this.agreementsTemplates.length; i += 6) {
      rows.push(this.agreementsTemplates.slice(i, i + 6));
    }

    return rows;
  }

  createDocument(template: any) {
    if (!template.currentVersionId) {
      this.errorMessage = 'Upload a DOCX file for this template before creating a document.';
      return;
    }
    this.creatingTemplateId = template.id;
    this.errorMessage = '';
    this.http.post<any>(`${this.apiUrl}/agreements`, { templateVersionId: template.currentVersionId }).subscribe({
      next: agreement => {
        this.creatingTemplateId = null;
        this.router.navigate(['/agreements/fill', agreement.id]);
      },
      error: err => {
        this.creatingTemplateId = null;
        this.errorMessage = err?.error?.message || err?.error?.error || 'Unable to create document.';
        this.cdr.detectChanges();
      }
    });
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.src = 'icons/template-default.png';
  }

  getAvatarUrl(userId: string | number | null | undefined): string | null {
    if (!userId) return null;
    return `${this.apiUrl}/users/${userId}/avatar?t=${this.avatarTimestamp}`;
  }

  getInitials(): string {
    const name = this.currentUser.fullName || this.currentUser.email.split('@')[0] || 'User';
    if (name.includes(' ')) {
      const parts = name.split(' ');
      if (parts.length > 1) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      }
    }
    return name.substring(0, 2).toUpperCase();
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




  currentUser: any = {
    email: '',
    fullName: '',
    role: '',
    profilePicture: null
  };
  currentDate = new Date();

  currentTime = '';

  private clockInterval?: ReturnType<typeof setInterval>;

  isBusinessCardExpanded = false;

  imageError = false;

  // avatarTimestamp = Date.now();

  private updateClock(): void {

    const now = new Date();

    this.currentDate = now;

    this.currentTime = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

  }

  openBusinessCard(): void {

    this.isBusinessCardExpanded = true;

    document.body.classList.add('overflow-hidden');

  }

  closeBusinessCard(): void {

    this.isBusinessCardExpanded = false;

    document.body.classList.remove('overflow-hidden');

  }

  openCargoApp(): void {
    window.open(
      'https://play.google.com/store/apps/details?id=com.captaincargo.logisticsapp',
      '_blank',
      'noopener,noreferrer'
    );
  }

  openCargoDashboard(): void {
    window.open(
      'https://app.captaincargo.co/login',
      '_blank',
      'noopener,noreferrer'
    );
  }

  openCargoWeb(): void {
    window.open(
      'https://www.captaincargo.co/',
      '_blank',
      'noopener,noreferrer'
    );
  }


}
