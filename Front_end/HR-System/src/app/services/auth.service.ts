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

    login(email: string, password: string) {
        return this.http.post<any>(`${this.BaseUrl}/auth/login`, { email, password });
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
        
        // 1. Clear session immediately to guarantee logout action is responsive and secure
        this.clearSession();

        // 2. Perform push notification unsubscription in the background (non-blocking)
        this.pushService.unsubscribeFromPush().then(() => {
            console.log('AuthService: Unsubscribed from push notifications successfully');
        }).catch(err => {
            console.warn('AuthService: Failed to unsubscribe from push on logout', err);
        });

        // 3. Immediately redirect to login screen
        this.router.navigate(['/login']);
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
                this.router.navigate(['/login']);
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
