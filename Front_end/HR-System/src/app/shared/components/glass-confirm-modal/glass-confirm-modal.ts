import {
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  Output,
} from '@angular/core';
import { CommonModule } from '@angular/common';

export type GlassModalTheme =
  | 'purple'
  | 'green'
  | 'blue'
  | 'amber'
  | 'pink'
  | 'orange';

export type GlassModalIcon =
  | 'warning'
  | 'delete'
  | 'success'
  | 'error'
  | 'approve'
  | 'reject'
  | 'employee'
  | 'agreement'
  | 'folder'
  | 'payroll'
  | 'archive';

export type GlassModalMode =
  | 'confirm'
  | 'success'
  | 'error';

@Component({
  selector: 'app-glass-confirm-modal',
  imports: [CommonModule],
  templateUrl: './glass-confirm-modal.html',
  styleUrl: './glass-confirm-modal.css',
})
export class GlassConfirmModal implements OnChanges{

  /* -------------------------
      Visibility
  --------------------------*/

  @Input()
  visible = false;

  /* -------------------------
      Content
  --------------------------*/

  @Input()
  title = 'Confirmation';

  @Input()
  message = 'Are you sure you want to continue?';

  @Input()
  confirmText = 'Confirm';

  @Input()
  cancelText = 'Cancel';

  @Input()
  mode: GlassModalMode = 'confirm';

  @Input()
  autoClose = false;

  @Input()
  autoCloseDelay = 2000;

  /* -------------------------
      Behaviour
  --------------------------*/

  @Input()
  loading = false;

  @Input()
  closeOnBackdrop = true;

  @Input()
  closeOnEscape = true;

  @Input()
  showCancel = true;

  /* -------------------------
      Theme
  --------------------------*/

  @Input()
  theme: GlassModalTheme = 'purple';

  @Input()
  icon: GlassModalIcon = 'warning';

  /* -------------------------
      Outputs
  --------------------------*/

  @Output()
  confirm = new EventEmitter<void>();

  @Output()
  cancel = new EventEmitter<void>();

  /* -------------------------
      Theme Map
  --------------------------*/

  readonly themes: Record<
    GlassModalTheme,
    { bg: string; glow: string }
  > = {

      purple: {
        bg: 'from-[#c9b8f5] to-[#8b7ae0]',
        glow:
          'shadow-[0_25px_60px_-10px_rgba(139,122,224,0.55)]',
      },

      green: {
        bg: 'from-[#7fe8b8] to-[#3fc98a]',
        glow:
          'shadow-[0_25px_60px_-10px_rgba(63,201,138,0.55)]',
      },

      blue: {
        bg: 'from-[#6fa8f5] to-[#3d6fe0]',
        glow:
          'shadow-[0_25px_60px_-10px_rgba(61,111,224,0.55)]',
      },

      amber: {
        bg: 'from-[#f5cf7f] to-[#e0a13d]',
        glow:
          'shadow-[0_25px_60px_-10px_rgba(224,161,61,0.55)]',
      },

      pink: {
        bg: 'from-[#f5a8d0] to-[#e0619f]',
        glow:
          'shadow-[0_25px_60px_-10px_rgba(224,97,159,0.55)]',
      },

      orange: {
        bg: 'from-[#ffbf80] to-[#ff7b2d]',
        glow:
          'shadow-[0_25px_60px_-10px_rgba(255,123,45,0.55)]',
      },

    };

  get themeStyle() {
    return this.themes[this.theme];
  }

  /* -------------------------
      Events
  --------------------------*/

  onConfirm(): void {

    if (this.loading) {
      return;
    }

    this.confirm.emit();

  }

  onCancel(): void {

    if (this.loading) {
      return;
    }

    this.cancel.emit();

  }

  onBackdropClick(): void {

    if (!this.closeOnBackdrop) {
      return;
    }

    this.onCancel();

  }

  stopPropagation(event: MouseEvent): void {

    event.stopPropagation();

  }

  @HostListener('document:keydown.escape')
  handleEscape(): void {

    if (!this.visible) {
      return;
    }

    if (!this.closeOnEscape) {
      return;
    }

    if (this.loading) {
      return;
    }

    this.onCancel();

  }
ngOnChanges(): void {

  if (
    this.visible &&
    this.autoClose &&
    (this.mode === 'success' || this.mode === 'error')
  ) {

    setTimeout(() => {

      this.cancel.emit();

    }, this.autoCloseDelay);

  }

}
}
