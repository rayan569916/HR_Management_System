import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { GlassCardComponent } from '../glass-card/glass-card.component';

@Component({
  selector: 'app-progress-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, GlassCardComponent],
  template: `
    <div *ngIf="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <!-- Backdrop -->
      <div class="absolute inset-0 bg-black/60 backdrop-blur-sm" (click)="close()"></div>
      
      <!-- Modal Content -->
      <div class="relative w-full max-w-lg animate-fade-in-up">
        <app-glass-card customClass="p-8 border-white/30">
          <div class="flex items-center gap-4 mb-6">
            <div class="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
            </div>
            <div>
              <h3 class="text-2xl font-bold text-white">{{ title }}</h3>
              <p class="text-white/60 text-sm">Log your current execution progress.</p>
            </div>
          </div>
          
          <form [formGroup]="progressForm" (ngSubmit)="submit()">
            <div class="space-y-2 mb-8">
              <label class="text-white/80 text-xs font-semibold uppercase tracking-wider ml-1">Progress Note *</label>
              <textarea formControlName="note" rows="5"
                        class="w-full bg-white/10 border border-white/20 rounded-2xl px-5 py-3 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-purple-400/50 transition-all"
                        placeholder="What have you accomplished so far? Any blockers?"></textarea>
              <div *ngIf="progressForm.get('note')?.touched && progressForm.get('note')?.invalid" class="text-red-400 text-xs ml-1">
                Progress note is required.
              </div>
            </div>
            
            <div class="flex gap-4">
              <button type="button" (click)="close()" class="flex-1 bg-white/10 hover:bg-white/20 text-white font-semibold py-3 rounded-xl transition-all">Cancel</button>
              <button type="submit" [disabled]="progressForm.invalid || isSubmitting" 
                      class="flex-1 bg-blue-600 hover:bg-blue-700 hover:shadow-blue-500/20 text-white font-bold py-3 rounded-xl shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                {{ isSubmitting ? 'Saving...' : 'Save Progress' }}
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
export class ProgressModalComponent {
  @Input() isOpen = false;
  @Input() title = 'Update Progress';
  @Input() isSubmitting = false;
  
  @Output() confirmAction = new EventEmitter<string>();
  @Output() cancelAction = new EventEmitter<void>();

  progressForm;

  constructor(private fb: FormBuilder) {
    this.progressForm = this.fb.group({
      note: ['', Validators.required]
    });
  }

  close() {
    this.progressForm.reset();
    this.cancelAction.emit();
  }

  submit() {
    if (this.progressForm.valid) {
      this.confirmAction.emit(this.progressForm.value.note || '');
    } else {
      this.progressForm.markAllAsTouched();
    }
  }
}
