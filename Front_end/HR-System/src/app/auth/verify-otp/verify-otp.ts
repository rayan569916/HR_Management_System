import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-verify-otp',
  imports: [FormsModule],
  templateUrl: './verify-otp.html',
  styleUrl: './verify-otp.css',
})
export class VerifyOtp {
  token!: string;
  otpCode!: number;

  router = inject(Router);
  auth = inject(AuthService);
  route = inject(ActivatedRoute);

  ngOnInit() {
    this.token = this.route.snapshot.queryParamMap.get('token')!;
  }

  verifyOtp() {
    this.auth.verifyOtp(this.token, this.otpCode)
      .subscribe({
        next: (response: any) => {
          alert('OTP Verified successfully');
          this.auth.saveToken(response.accessToken,response.refreshToken);
          if (response.user) this.auth.saveUser(response.user);
          this.router.navigate(['/dashboard']);
        },
        error: () => {
          alert('Invalid OTP');
        }
      });
  }
}
