import { Component, inject } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { Router } from '@angular/router';
import { QRCodeComponent } from 'angularx-qrcode';

@Component({
  selector: 'app-sign-up',
  imports: [QRCodeComponent],
  templateUrl: './sign-up.html',
  styleUrl: './sign-up.css',
})
export class SignUp {
  auth = inject(AuthService);
  router = inject(Router);

  qrCodeUrl: string = "";

enable2FA() {
    this.auth.enable2FA().subscribe({
      next: (res: any) => {
        // Access the key you defined in the Java Map (e.g., 'qrUrl')
        this.qrCodeUrl = res.qrUrl; 
        console.log('QR URL for generator:', this.qrCodeUrl);
      },
      error: (err) => {
        console.error('Failed to enable 2FA', err);
      }
    });
}
}
