import { inject, Injectable, PLATFORM_ID } from "@angular/core";
import { isPlatformBrowser } from "@angular/common";
import { environment } from "../environment/environment";
import { HttpClient } from "@angular/common/http";
import { Router } from "@angular/router";
import { Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { PushNotificationService } from "./push-notification.service";


@Injectable({
    providedIn: 'root'
})
export class AuthService {
    http = inject(HttpClient);
    router = inject(Router);
    BaseUrl = environment.apiUrl;
    platformId = inject(PLATFORM_ID);
    pushService = inject(PushNotificationService);
    get isBrowser(): boolean {
        return isPlatformBrowser(this.platformId);
    }

    loginwithGoogle() {
    // OAuth2 must bypass the API Gateway (JWT filter would block it)
    // Redirect directly to authservice
    window.location.href = `${environment.googleUrl}/oauth2/authorization/google`;
    }

    login(username: string, password: string) {
        return this.http.post<any>(`${this.BaseUrl}/auth/login`, { username, password });
    }

    verifyOtp(token: string, code: number) {
        return this.http.post(`${this.BaseUrl}/auth/verify-otp`, {}, { params: { token, code } });
    }

    getToken(): string | null {
        if (!this.isBrowser) return null;
        return localStorage.getItem('accessToken');
    }

    async logout() {
        if (!this.isBrowser) return;

        try {
            // Unsubscribe push notifications
            await this.pushService.unsubscribeFromPush();
        } catch (err) {
            console.warn('Failed to unsubscribe push', err);
        }

        // Clear Local Storage
        localStorage.clear();

        // Clear Session Storage
        sessionStorage.clear();

        // Clear IndexedDB
        if ('indexedDB' in window) {
            try {
                const databases = await (indexedDB as any).databases?.();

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

        // Clear Service Worker Cache
        if ('caches' in window) {
            try {
                const cacheNames = await caches.keys();
                await Promise.all(
                    cacheNames.map(cacheName => caches.delete(cacheName))
                );
            } catch (e) {
                console.warn('Cache cleanup failed', e);
            }
        }

        if ('serviceWorker' in navigator) {
            try {
                const registrations = await navigator.serviceWorker.getRegistrations();
                for (const registration of registrations) {
                    await registration.unregister();
                }
            } catch (e) {
                console.warn('Service worker cleanup failed', e);
            }
        }

        // Redirect
        window.location.href = '/landing';
    }

    clearSession() {
        if (!this.isBrowser) return;
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('jwt');
        localStorage.removeItem('user');
        localStorage.clear(); // Safe absolute wipe for PWAs & mobile browsers
    }

    saveUser(user: any) {
        if (!this.isBrowser) return;
        localStorage.setItem('user', JSON.stringify(user));
    }

    getUser(): any {
        if (!this.isBrowser) return null;
        const u = localStorage.getItem('user');
        return u ? JSON.parse(u) : null;
    }

    fetchAndSaveUser() {
        return this.http.get<any>(`${this.BaseUrl}/users/me`).pipe(
            tap(user => {
                const userMap = {
                    id: user.id,
                    email: user.email,
                    role: user.role,
                    fullName: user.fullName
                };
                this.saveUser(userMap);
            })
        );
    }

    ensureActiveSession(): Observable<boolean> {
        if (!this.isBrowser || !this.isLoggedIn()) {
            return of(false);
        }

        return this.fetchAndSaveUser().pipe(
            map(() => true),
            catchError((err) => {
                console.warn('AuthService: Active session check failed', err);
                this.clearSession();
                this.router.navigate(['/landing']);
                return of(false);
            })
        );
    }

    isLoggedIn() {
        if (!this.isBrowser) return false;
        return localStorage.getItem('accessToken') !== null;
    }

    saveToken(accessToken: string, refreshToken: string) {
        if (!this.isBrowser) {
            console.warn('AuthService: saveToken called outside of browser context, skipping.');
            return;
        }
        console.log('AuthService: Saving tokens to localStorage');
        localStorage.setItem('accessToken', accessToken);
        localStorage.setItem('refreshToken', refreshToken);
        localStorage.setItem('loginTimestamp', Date.now().toString());
        setTimeout(() => {
            this.pushService.subscribeToPush();
        }, 1500);
    }

    enable2FA(){
        return this.http.post(`${this.BaseUrl}/auth/enable-2fa`,{})
    }

    refreshToken() {
        const refreshToken = localStorage.getItem('refreshToken');
        return this.http.post(`${this.BaseUrl}/auth/refresh`, { refreshToken }).pipe(
            tap(res => console.log('AuthService: refreshToken response received:', res))
        );
    }

    getUserRole(): string | null {
        if (!this.isBrowser) return null;
        const token = localStorage.getItem('accessToken');
        if (!token) return null;
        try {
            let payload = token.split('.')[1];
            // Fix base64url to base64
            payload = payload.replace(/-/g, '+').replace(/_/g, '/');
            const decoded = JSON.parse(window.atob(payload));
            return decoded.role;
        } catch (e) {
            return null;
        }
    }

    getUserEmail(): string | null {
        if (!this.isBrowser) return null;
        const token = localStorage.getItem('accessToken');
        if (!token) return null;
        try {
            let payload = token.split('.')[1];
            // Fix base64url to base64
            payload = payload.replace(/-/g, '+').replace(/_/g, '/');
            const decoded = JSON.parse(window.atob(payload));
            return decoded.sub;
        } catch (e) {
            return null;
        }
    }

    getUserFullName(): string | null {
        if (!this.isBrowser) return null;
        const token = localStorage.getItem('accessToken');
        if (!token) return null;
        try {
            let payload = token.split('.')[1];
            payload = payload.replace(/-/g, '+').replace(/_/g, '/');
            const decoded = JSON.parse(window.atob(payload));
            return decoded.fullName;
        } catch (e) {
            return null;
        }
    }
}
