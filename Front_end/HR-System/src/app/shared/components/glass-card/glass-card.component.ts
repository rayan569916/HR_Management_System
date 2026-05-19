import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-glass-card',
  standalone: true,
  template: `
    <div [class]="'bg-white/30 backdrop-blur-md border border-[rgba(255,255,255,0.35)] rounded-2xl shadow-xl overflow-hidden ' + customClass">
      <ng-content></ng-content>
    </div>
  `,
})
export class GlassCardComponent {
  @Input() customClass: string = 'p-6';
}
