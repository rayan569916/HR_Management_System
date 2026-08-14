import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CanActivateFn, Router } from '@angular/router';
import { map, catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import { PayrollService } from '../../services/payroll.service';



export const userManagementGuard: CanActivateFn = () =>  {
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);
  
  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  return inject(PayrollService).getMyPermissions().pipe(
    map(res => {
      if (res.permissions && res.permissions.includes('USER_MANAGEMENT')) {
        console.log('[userManagementGuard] Access granted.');
        return true;
      }
      console.log('[userManagementGuard] Access denied. Redirecting to /login');
      router.navigate(['/portal']); // Redirect to portal instead of login if they are already logged in
      return false;
    }),
    catchError((err) => {
      console.error('[userManagementGuard] Error calling permissions/me:', err);
      router.navigate(['/login']);
      return of(false);
    })
  );
};