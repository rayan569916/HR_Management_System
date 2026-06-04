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
  requestId = signal<number>(0);

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      this.requestId.set(params['id'] ? Number(params['id']) : 0);
    });
  }
}
