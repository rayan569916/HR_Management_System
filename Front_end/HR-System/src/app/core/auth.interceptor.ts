import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
    const router = inject(Router);
    const authService = inject(AuthService);
    const platformId = inject(PLATFORM_ID);
    const isBrowser = isPlatformBrowser(platformId);

    // Skip on SSR — localStorage is unavailable
    if (!isBrowser) {
        return next(req);
    }

    const accessToken = localStorage.getItem('accessToken');
    const refreshToken = localStorage.getItem('refreshToken');

    // Skip attaching token for auth endpoints (login, refresh, etc.)
    const isAuthRequest = req.url.includes('/auth/');

    let authReq = req;
    if (accessToken && !isAuthRequest) {
        authReq = req.clone({
            setHeaders: { Authorization: `Bearer ${accessToken}` }
        });
        console.log('AuthInterceptor: Attaching token to request', req.url, 'Token start:', accessToken.substring(0, 10));
    } else if (!isAuthRequest) {
        console.warn('AuthInterceptor: No access token found for request', req.url);
    }

    return next(authReq).pipe(
        catchError((error: HttpErrorResponse) => {
            if (error.status === 401 && refreshToken && !isAuthRequest) {
                console.warn('AuthInterceptor: 401 detected, attempting token refresh...', req.url);
                return authService.refreshToken().pipe(
                    switchMap((response: any) => {
                        console.log('AuthInterceptor: Token refresh successful', response);
                        const newAccessToken = response.accessToken;
                        if (!newAccessToken) {
                            throw new Error('No access token in refresh response');
                        }
                        localStorage.setItem('accessToken', newAccessToken);

                        const retryReq = req.clone({
                            setHeaders: {
                                Authorization: `Bearer ${newAccessToken}`
                            }
                        });

                        console.log('AuthInterceptor: Retrying original request with new token');
                        return next(retryReq);
                    }),
                    catchError((refreshError: HttpErrorResponse) => {
                        console.error('AuthInterceptor: Token refresh failed', refreshError);
                        localStorage.removeItem('accessToken');
                        localStorage.removeItem('refreshToken');
                        localStorage.removeItem('user');
                        router.navigate(['/landing']);
                        localStorage.clear();
                        sessionStorage.clear();
                        if ('indexedDB' in window) {
                            try {
                                const databases = (indexedDB as any).databases?.();

                                if (databases) {
                                    for (const db of databases) {
                                        if (db.name) {
                                            indexedDB.deleteDatabase(db.name);
                                        }
                                    }
                                }
                            } catch (e) {
                                console.warn('IndexedDB cleanup failed', e);
                            }
                        }


                        return throwError(() => refreshError);
                    })
                );
            }
            return throwError(() => error);
        })
    );
}