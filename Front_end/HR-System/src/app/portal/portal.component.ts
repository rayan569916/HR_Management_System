import { Component, OnInit, OnDestroy, inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { GlassCardComponent } from '../shared/components/glass-card/glass-card.component';
import { AuthService } from '../services/auth.service';
import { PayrollService } from '../services/payroll.service';

@Component({
  selector: 'app-portal',
  standalone: true,
  imports: [CommonModule, GlassCardComponent],
  templateUrl: './portal.component.html',
  styleUrl: './portal.component.css'
})
export class PortalComponent implements OnInit, OnDestroy {
  router = inject(Router);
  platformId = inject(PLATFORM_ID);
  authService = inject(AuthService);
  payrollService = inject(PayrollService);
  cdr = inject(ChangeDetectorRef);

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

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.userFullName = this.authService.getUserFullName() || 'Employee';
      this.userRole = this.authService.getUserRole() || 'Staff';
      this.payrollService.getMyPermissions().subscribe({
        next: (response) => {
          this.canOpenPayroll = response.permissions.includes('PAYROLL_VIEW') || response.permissions.includes('PAYROLL_MANAGER');
          this.cdr.detectChanges();
        },
        error: () => {
          this.canOpenPayroll = false;
          this.cdr.detectChanges();
        }
      });

      this.startRotationInterval();
    }
  }

  ngOnDestroy() {
    this.stopRotationInterval();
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

  // Future integration hooks
  openWhatsApp() {
    // Optionally implement wa.me link
    console.log('WhatsApp clicked');
  }

  openPayroll() {
    this.router.navigate(['/payroll']);
  }

  openAgreements() {
    this.router.navigate(['/agreements/home']);
  }
}
