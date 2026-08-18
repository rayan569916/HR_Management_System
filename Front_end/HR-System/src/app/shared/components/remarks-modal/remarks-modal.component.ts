import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { GlassCardComponent } from '../glass-card/glass-card.component';

@Component({
  selector: 'app-remarks-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, GlassCardComponent],
  template: `
    <div *ngIf="isOpen" class="fixed inset-0 z-10001 flex items-center justify-center p-4">
      <!-- Backdrop -->
      <div class="absolute inset-0 bg-black/60 backdrop-blur-sm" (click)="close()"></div>
      
      <!-- Modal Content -->
      <div class="relative w-full max-w-md animate-fade-in-up">
        <app-glass-card customClass="p-8 border-white/30">
          <h3 class="text-2xl font-bold text-white mb-2">{{ title }}</h3>
          <p class="text-white/60 text-sm mb-6">{{ description }}</p>
          
          <form [formGroup]="remarksForm" (ngSubmit)="submit()">
            <div class="space-y-2 mb-8">
              <label class="text-white/80 text-xs font-semibold uppercase tracking-wider ml-1">Remarks {{ isRemarksRequired ? '*' : '(Optional)' }}</label>
              <textarea formControlName="remarks" rows="4"
                        class="w-full bg-white/10 border border-white/20 rounded-2xl px-5 py-3 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-purple-400/50 transition-all"
                        placeholder="Add your comments here..."></textarea>
              <div *ngIf="remarksForm.get('remarks')?.touched && remarksForm.get('remarks')?.invalid" class="text-red-400 text-xs ml-1">
                Remarks are required for this action.
              </div>
            </div>
            
            <div class="flex gap-4">
              <button type="button" (click)="close()" class="flex-1 bg-white/10 hover:bg-white/20 text-white font-semibold py-3 rounded-xl transition-all">Cancel</button>
              <button type="submit" [disabled]="remarksForm.invalid || isSubmitting" 
                      [ngClass]="confirmButtonClass"
                      class="flex-1 text-white font-bold py-3 rounded-xl shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                {{ isSubmitting ? 'Processing...' : confirmText }}
              </button>
            </div>
          </form>
        </app-glass-card>
      </div>
    </div>
  `,
  styles: [`
    .animate-fade-in-up {
      animation: fadeInUp 0.3s ease-out;
    }
    @keyframes fadeInUp {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `]
})
export class RemarksModalComponent {
  @Input() isOpen = false;
  @Input() title = 'Confirm Action';
  @Input() description = 'Please provide any remarks.';
  @Input() confirmText = 'Confirm';
  @Input() actionType: 'APPROVE' | 'REJECT' | 'DELETE' | 'REOPEN' | 'CLOSE' = 'APPROVE';
  @Input() isSubmitting = false;
  
  @Output() confirmAction = new EventEmitter<string>();
  @Output() cancelAction = new EventEmitter<void>();

  remarksForm;

  get confirmButtonClass() {
    return (this.actionType === 'REJECT' || this.actionType === 'DELETE')
      ? 'bg-red-500 hover:bg-red-600 hover:shadow-red-500/20' 
      : 'bg-purple-600 hover:bg-purple-700 hover:shadow-purple-500/20';
  }

  get isRemarksRequired() {
    return this.actionType === 'REJECT' || this.actionType === 'DELETE' || this.actionType === 'REOPEN';
  }

  constructor(private fb: FormBuilder) {
    this.remarksForm = this.fb.group({
      remarks: ['']
    });
  }

  ngOnChanges() {
    if (this.isRemarksRequired) {
      this.remarksForm.get('remarks')?.setValidators([Validators.required]);
    } else {
      this.remarksForm.get('remarks')?.clearValidators();
    }
    this.remarksForm.get('remarks')?.updateValueAndValidity();
  }

  close() {
    this.remarksForm.reset();
    this.cancelAction.emit();
  }

  submit() {
    if (this.remarksForm.valid) {
      this.confirmAction.emit(this.remarksForm.value.remarks || '');
    } else {
      this.remarksForm.markAllAsTouched();
    }
  }
}
