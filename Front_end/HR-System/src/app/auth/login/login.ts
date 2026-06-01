import { Component, inject, signal, OnInit, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login implements OnInit {
  platformId = inject(PLATFORM_ID);

  auth = inject(AuthService);
  router = inject(Router);
  route = inject(ActivatedRoute);
  username = '';
  password = '';
  errorMessage = signal<string | null>(null);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.route.queryParams.subscribe(params => {
        const accessToken = params['accessToken'];
        const refreshToken = params['refreshToken'];
        const error = params['error'];

        if (accessToken && refreshToken) {
          console.log('Login component: Tokens detected in URL via observable. AccessToken length:', accessToken.length);
          this.auth.saveToken(accessToken, refreshToken);
          
          this.auth.fetchAndSaveUser().subscribe({
            next: () => {
              setTimeout(() => {
                this.router.navigate(['/portal']);
              }, 100);
            },
            error: (err) => {
              console.error('Failed to fetch user profile after Google login', err);
              setTimeout(() => {
                this.router.navigate(['/portal']);
              }, 100);
            }
          });
        } else if (error === 'no_account') {
          console.error('Login component: Error in URL: no_account');
          this.errorMessage.set('No account found for this Google email. Please contact your administrator.');
        }
      });
    }
  }
  loginWithGoogle() {
    this.auth.loginwithGoogle();
  }

  loginManual() {
    this.auth.login(this.username, this.password).subscribe({
      next: (res: any) => {
        if (res.accessToken && res.refreshToken) {
          this.auth.saveToken(res.accessToken, res.refreshToken);
          this.auth.fetchAndSaveUser().subscribe({
            next: () => this.router.navigate(['/portal']),
            error: (err) => {
              console.error('Failed to fetch user profile after login', err);
              if (res.user) this.auth.saveUser(res.user);
              this.router.navigate(['/portal']);
            }
          });
        } else if (res.tempToken) {
          this.router.navigate(['/verify-otp'], { queryParams: { token: res.tempToken } });
        }
      },
      error: (err) => {
        console.error('Login failed', err);
        const msg = err.error?.message || 'Invalid credentials or server error';
        this.errorMessage.set(msg);
      }
    });
  }
}
