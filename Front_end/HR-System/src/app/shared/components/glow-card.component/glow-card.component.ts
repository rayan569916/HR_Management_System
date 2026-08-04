import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';

export type GlowVariant = 'purple' | 'green' | 'blue' | 'amber' | 'pink';

@Component({
  selector: 'app-glow-card.component',
  imports: [CommonModule],
  templateUrl: './glow-card.component.html',
  styleUrl: './glow-card.component.css',
})
export class GlowCardComponent {
  variant = input<GlowVariant>('purple');
  label = input.required<string>();

  // Tailwind classes per variant — background gradient + ambient glow shadow color.
  private readonly styles: Record<GlowVariant, { bg: string; glow: string }> = {
    purple: { bg: 'from-[#c9b8f5] to-[#8b7ae0]', glow: 'shadow-[0_25px_60px_-10px_rgba(139,122,224,0.55)]' },
    green: { bg: 'from-[#7fe8b8] to-[#3fc98a]', glow: 'shadow-[0_25px_60px_-10px_rgba(63,201,138,0.55)]' },
    blue: { bg: 'from-[#6fa8f5] to-[#3d6fe0]', glow: 'shadow-[0_25px_60px_-10px_rgba(61,111,224,0.55)]' },
    amber: { bg: 'from-[#f5cf7f] to-[#e0a13d]', glow: 'shadow-[0_25px_60px_-10px_rgba(224,161,61,0.55)]' },
    pink: { bg: 'from-[#f5a8d0] to-[#e0619f]', glow: 'shadow-[0_25px_60px_-10px_rgba(224,97,159,0.55)]' },
  };

  get bgClass(): string {
    return this.styles[this.variant()].bg;
  }

  get glowClass(): string {
    return this.styles[this.variant()].glow;
  }

}
