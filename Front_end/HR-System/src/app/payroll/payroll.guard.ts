import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { PayrollService } from '../services/payroll.service';
import { map, catchError } from 'rxjs/operators';
import { of } from 'rxjs';

export const payrollManagerGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(PayrollService).getMyPermissions().pipe(
    map(res => {
      if (res.permissions && res.permissions.includes('PAYROLL_MANAGER')) return true;
      router.navigate(['/payroll/overview']);
      return false;
    }),
    catchError(() => {
      router.navigate(['/payroll/overview']);
      return of(false);
    })
  );
};

export const payrollReportGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(PayrollService).getMyPermissions().pipe(
    map(res => {
      if (res.permissions && (res.permissions.includes('PAYROLL_REPORT_VIEW') || res.permissions.includes('PAYROLL_MANAGER'))) return true;
      router.navigate(['/payroll/overview']);
      return false;
    }),
    catchError(() => {
      router.navigate(['/payroll/overview']);
      return of(false);
    })
  );
};
