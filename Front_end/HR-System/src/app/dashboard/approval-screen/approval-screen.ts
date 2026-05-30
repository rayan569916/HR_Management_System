import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { HistoryComponent } from '../approvals/history/history';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-approval-screen',
  imports: [HistoryComponent],
  templateUrl: './approval-screen.html',
  styleUrl: './approval-screen.css',
})
export class ApprovalScreen implements OnInit {

  authService = inject(AuthService);
  UserRole = signal<string>(this.authService.getUserRole()!);
  route = inject(ActivatedRoute);

  ngOnInit() {
  }
}
