import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { AuthService } from "./services/auth.service";
import { catchError, map, of } from "rxjs";

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  
  // During Server-Side Rendering (SSR), bypass the check since localStorage is unavailable.
  // The actual check will run immediately on the browser client during hydration.
  if (!auth.isBrowser) {
    return true;
  }
  
  if (!auth.isLoggedIn()) {
    router.navigate(['/landing']);
    return false;
  }

  return auth.ensureActiveSession();
};

export const redirectIfLoggedInGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  
  if (!auth.isBrowser) {
    return true;
  }
  
  if (auth.isLoggedIn()) {
    router.navigate(['/portal']);
    return false;
  }
  
  return true;
};

export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  
  if (!auth.isBrowser) {
    return true;
  }
  
  if (!auth.isLoggedIn()) {
    router.navigate(['/landing']);
    return false;
  }
  
  return auth.ensureActiveSession().pipe(
    map((isActive) => {
      if (!isActive) return false;

      const userRole = auth.getUserRole();
      const expectedRoles = route.data?.['expectedRoles'] as string[];

      if (userRole && expectedRoles && expectedRoles.includes(userRole)) {
        return true;
      }

      // If role is not allowed, redirect to default dashboard home
      router.navigate(['/dashboard/home']);
      return false;
    }),
    catchError(() => {
      router.navigate(['/landing']);
      return of(false);
    })
  );
};
