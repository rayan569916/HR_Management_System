import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-glass-card',
  standalone: true,
  template: `
    <div [class]="'bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl shadow-xl overflow-hidden ' + customClass">
      <ng-content></ng-content>
    </div>
  `,
})
export class GlassCardComponent {
  @Input() customClass: string = 'p-6';
}
