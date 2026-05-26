import { Component, Input, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span [class]="'px-3 py-1 rounded-full text-xs font-bold tracking-wider ' + badgeClasses()">
      {{ status }}
    </span>
  `,
})
export class StatusBadgeComponent {
  @Input() set statusValue(val: string) {
    this._status.set(val);
  }
  
  get status() {
    return this._status();
  }

  private _status = signal<string>('PENDING');

  badgeClasses = computed(() => {
    switch (this._status()) {
      case 'APPROVED':
      case 'CLOSED':
        return 'bg-green-500/20 text-green-900 border border-green-500/30 text-[10px]';
      case 'USER_COMPLETED_WAITING_REQUESTER_APPROVAL':
        return 'bg-amber-500/20 text-amber-900 border border-amber-500/30 text-[10px]';
      case 'REJECTED_BY_MANAGER':
      case 'REJECTED_BY_ADMIN':
      case 'REJECTED_BY_SUPER_ADMIN':
        return 'bg-red-500/20 text-red-900 border border-red-500/30 text-[10px]';
      case 'IN_PROGRESS':
        return 'bg-blue-500/20 text-blue-900 border border-blue-500/30 text-[10px]';
      case 'REOPENED':
        return 'bg-purple-500/20 text-purple-900 border border-purple-500/30 text-[10px]';
      default:
        // Pending states
        return 'bg-yellow-500/20 text-yellow-900 border border-yellow-500/30 text-[10px]';
    }
  });
}
