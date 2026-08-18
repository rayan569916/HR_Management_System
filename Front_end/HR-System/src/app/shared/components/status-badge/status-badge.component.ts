import { Component, Input, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span
      class="
        inline-flex
        items-center
        gap-2

        rounded-full

        border

        px-3
        py-1.5

        text-[10px]
        font-bold
        uppercase
        tracking-[0.08em]

        whitespace-nowrap

        backdrop-blur-xl

        transition-all
        duration-300

        shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)]
      "
      [class]="badgeClasses()"
    >

      <!-- Ambient status glow -->
      <span
        class="
          relative
          flex
          h-2
          w-2
          shrink-0
          items-center
          justify-center
        "
      >

        <!-- Outer glow -->
        <span
          class="
            absolute
            inset-[-3px]
            rounded-full
            opacity-60
            blur-[3px]
          "
          [class]="dotGlowClass()"
        ></span>

        <!-- Pulse -->
        <span
          class="
            absolute
            inset-0
            rounded-full
            animate-pulse
          "
          [class]="dotGlowClass()"
        ></span>

        <!-- Actual dot -->
        <span
          class="
            relative
            z-10
            h-1.5
            w-1.5
            rounded-full
          "
          [class]="dotClass()"
        ></span>

      </span>

      <!-- Status -->
      <span class="relative z-10">
        {{ formattedStatus() }}
      </span>

    </span>
  `,
})
export class StatusBadgeComponent {

  @Input()
  set statusValue(val: string) {
    this._status.set(val || 'PENDING');
  }

  get status() {
    return this._status();
  }

  private _status = signal<string>('PENDING');


  // =====================================================
  // FORMATTED STATUS
  // =====================================================

  formattedStatus = computed(() => {

    return this._status()
      .replaceAll('_', ' ')
      .replace(/\b\w/g, char => char.toUpperCase());

  });


  // =====================================================
  // BADGE
  // =====================================================

  badgeClasses = computed(() => {

    switch (this._status()) {

      // GREEN
      case 'APPROVED':
      case 'CLOSED':

        return `
          border-emerald-400/25
          bg-emerald-500/[0.08]
          text-emerald-300

          shadow-[inset_0_1px_1px_rgba(255,255,255,0.07),
                  0_0_18px_rgba(16,185,129,0.10)]
        `;


      // AMBER
      case 'USER_COMPLETED_WAITING_REQUESTER_APPROVAL':

        return `
          border-amber-400/25
          bg-amber-500/[0.08]
          text-amber-300

          shadow-[inset_0_1px_1px_rgba(255,255,255,0.07),
                  0_0_18px_rgba(245,158,11,0.10)]
        `;


      // RED
      case 'REJECTED_BY_MANAGER':
      case 'REJECTED_BY_ADMIN':
      case 'REJECTED_BY_SUPER_ADMIN':

        return `
          border-red-400/25
          bg-red-500/[0.08]
          text-red-300

          shadow-[inset_0_1px_1px_rgba(255,255,255,0.07),
                  0_0_18px_rgba(239,68,68,0.10)]
        `;


      // BLUE
      case 'IN_PROGRESS':

        return `
          border-blue-400/25
          bg-blue-500/[0.08]
          text-blue-300

          shadow-[inset_0_1px_1px_rgba(255,255,255,0.07),
                  0_0_18px_rgba(59,130,246,0.10)]
        `;


      // PURPLE
      case 'REOPENED':

        return `
          border-violet-400/25
          bg-violet-500/[0.08]
          text-violet-300

          shadow-[inset_0_1px_1px_rgba(255,255,255,0.07),
                  0_0_18px_rgba(139,92,246,0.12)]
        `;


      // DEFAULT / PENDING

      default:

        return `
          border-yellow-400/25
          bg-yellow-500/[0.08]
          text-yellow-300

          shadow-[inset_0_1px_1px_rgba(255,255,255,0.07),
                  0_0_18px_rgba(234,179,8,0.10)]
        `;
    }

  });


  // =====================================================
  // DOT
  // =====================================================

  dotClass = computed(() => {

    switch (this._status()) {

      case 'APPROVED':
      case 'CLOSED':
        return 'bg-emerald-400';

      case 'USER_COMPLETED_WAITING_REQUESTER_APPROVAL':
        return 'bg-amber-400';

      case 'REJECTED_BY_MANAGER':
      case 'REJECTED_BY_ADMIN':
      case 'REJECTED_BY_SUPER_ADMIN':
        return 'bg-red-400';

      case 'IN_PROGRESS':
        return 'bg-blue-400';

      case 'REOPENED':
        return 'bg-violet-400';

      default:
        return 'bg-yellow-400';

    }

  });


  // =====================================================
  // DOT AMBIENT GLOW
  // =====================================================

  dotGlowClass = computed(() => {

    switch (this._status()) {

      case 'APPROVED':
      case 'CLOSED':
        return 'bg-emerald-400';

      case 'USER_COMPLETED_WAITING_REQUESTER_APPROVAL':
        return 'bg-amber-400';

      case 'REJECTED_BY_MANAGER':
      case 'REJECTED_BY_ADMIN':
      case 'REJECTED_BY_SUPER_ADMIN':
        return 'bg-red-400';

      case 'IN_PROGRESS':
        return 'bg-blue-400';

      case 'REOPENED':
        return 'bg-violet-400';

      default:
        return 'bg-yellow-400';

    }

  });

}