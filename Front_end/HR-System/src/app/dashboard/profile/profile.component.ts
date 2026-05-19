import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, GlassCardComponent],
  template: `
    <div class="max-w-4xl mx-auto h-full flex flex-col gap-6 sm:gap-8 pb-10">
      
      <!-- Header -->
      <div class="mb-2">
        <h2 class="text-2xl sm:text-3xl font-bold text-[#111827] tracking-tight">My Profile</h2>
        <p class="text-[#6B7280] text-xs sm:text-sm mt-1">Manage your account settings and preferences.</p>
      </div>

      <!-- Profile Header Card -->
      <app-glass-card customClass="p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
        <div class="w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-gradient-to-tr from-[#7C3AED] to-[#EC4899] border-4 border-[rgba(255,255,255,0.35)] shadow-xl flex items-center justify-center text-3xl font-bold text-white">
          {{ getInitials() }}
        </div>
        
        <div class="flex-1">
          <h3 class="text-2xl font-bold text-[#111827] mb-1">{{ userName }}</h3>
          <p class="text-[#F5192B] font-bold mb-4">{{ authService.getUserRole() }}</p>
          
          <div class="flex flex-wrap justify-center sm:justify-start gap-4 text-sm text-[#6B7280]">
            <div class="flex items-center gap-2 font-semibold">
              <svg class="w-4 h-4 text-[#9CA3AF]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg>
              {{ authService.getUserEmail() }}
            </div>
            <div class="flex items-center gap-2 font-semibold">
              <svg class="w-4 h-4 text-[#9CA3AF]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path></svg>
              Status: <span class="text-[#16A34A] font-bold uppercase tracking-widest text-[10px] bg-green-500/10 px-2 py-0.5 rounded-full border border-green-500/20">Online</span>
            </div>
          </div>
        </div>
        
        <div class="mt-4 sm:mt-0">
          <button class="bg-white/20 hover:bg-white/40 text-[#111827] font-bold py-2 px-6 rounded-xl border border-[rgba(255,255,255,0.35)] transition-all text-sm shadow-sm">
            Edit Profile
          </button>
        </div>
      </app-glass-card>

      <!-- Account Settings -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <app-glass-card customClass="p-6">
          <h4 class="text-lg font-bold text-[#111827] mb-4 flex items-center gap-2">
            <svg class="w-5 h-5 text-[#7C3AED]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
            Preferences
          </h4>
          
          <div class="space-y-4">
            <div class="flex items-center justify-between py-2 border-b border-[rgba(255,255,255,0.2)]">
              <div>
                <div class="text-[#111827] font-bold">Email Notifications</div>
                <div class="text-[#6B7280] text-xs font-semibold mt-0.5">Receive updates on your requests</div>
              </div>
              <div class="w-10 h-6 bg-[#7C3AED] rounded-full relative cursor-pointer shadow-inner">
                <div class="w-4 h-4 bg-white rounded-full absolute right-1 top-1 shadow-sm"></div>
              </div>
            </div>
            
            <div class="flex items-center justify-between py-2 border-b border-[rgba(255,255,255,0.2)]">
              <div>
                <div class="text-[#111827] font-bold">Dark Mode</div>
                <div class="text-[#6B7280] text-xs font-semibold mt-0.5">App appearance theme</div>
              </div>
              <div class="w-10 h-6 bg-[#7C3AED] rounded-full relative cursor-pointer shadow-inner">
                <div class="w-4 h-4 bg-white rounded-full absolute right-1 top-1 shadow-sm"></div>
              </div>
            </div>
          </div>
        </app-glass-card>

        <app-glass-card customClass="p-6">
          <h4 class="text-lg font-bold text-[#111827] mb-4 flex items-center gap-2">
            <svg class="w-5 h-5 text-[#7C3AED]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
            Security
          </h4>
          
          <div class="space-y-4">
            <button class="w-full text-left py-3 px-4 bg-white/20 hover:bg-white/40 rounded-xl transition-colors text-[#111827] text-sm font-bold border border-[rgba(255,255,255,0.35)] shadow-sm">
              Change Password
            </button>
            <button class="w-full text-left py-3 px-4 bg-white/20 hover:bg-white/40 rounded-xl transition-colors text-[#111827] text-sm font-bold border border-[rgba(255,255,255,0.35)] shadow-sm">
              Two-Factor Authentication
            </button>
          </div>
        </app-glass-card>
      </div>

    </div>
  `
})
export class ProfileComponent {
  authService = inject(AuthService);

  get userName(): string {
    return this.authService.getUserFullName() || this.authService.getUserEmail()?.split('@')[0] || 'User';
  }

  getInitials() {
    const name = this.userName;
    if (name.includes(' ')) {
        const parts = name.split(' ');
        return (parts[0][0] + parts[parts.length-1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  }
}
