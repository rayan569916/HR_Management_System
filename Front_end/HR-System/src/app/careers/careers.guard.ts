import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CanActivateFn, Router } from '@angular/router';
import { PayrollService } from '../services/payroll.service';
import { map, catchError } from 'rxjs/operators';
import { of } from 'rxjs';

/**
 * Guard that allows access only to users who have the CAREER_MANAGEMENT permission.
 * Reuses the existing /payroll/permissions/me endpoint which returns all assigned codes.
 */
export const careerManagementGuard: CanActivateFn = () => {
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);
  
  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  return inject(PayrollService).getMyPermissions().pipe(
    map(res => {
      console.log('[careerManagementGuard] Response:', res);
      if (res.permissions && res.permissions.includes('CAREER_MANAGEMENT')) {
        console.log('[careerManagementGuard] Access granted.');
        return true;
      }
      console.log('[careerManagementGuard] Access denied. Redirecting to /login');
      router.navigate(['/portal']); // Redirect to portal instead of login if they are already logged in
      return false;
    }),
    catchError((err) => {
      console.error('[careerManagementGuard] Error calling permissions/me:', err);
      router.navigate(['/login']);
      return of(false);
    })
  );
};
