import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, SystemBanner } from '../../../services/service-request.service';

@Component({
  selector: 'app-banners',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, GlassCardComponent],
  templateUrl: './banners.component.html'
})
export class BannersAdminComponent implements OnInit {
  fb = inject(FormBuilder);
  requestService = inject(ServiceRequestService);

  banners = signal<SystemBanner[]>([]);
  isLoading = signal(false);
  isSubmitting = signal(false);
  editingBanner = signal<SystemBanner | null>(null);

  bannerForm = this.fb.group({
    title: ['', Validators.required],
    message: ['', Validators.required],
    isActive: [true]
  });

  ngOnInit() {
    this.loadBanners();
  }

  loadBanners() {
    this.isLoading.set(true);
    this.requestService.getAllBanners().subscribe({
      next: (data) => {
        this.banners.set(data || []);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load banners', err);
        this.isLoading.set(false);
      }
    });
  }

  editBanner(banner: SystemBanner) {
    this.editingBanner.set(banner);
    this.bannerForm.patchValue({
      title: banner.title,
      message: banner.message,
      isActive: banner.isActive
    });
  }

  cancelEdit() {
    this.editingBanner.set(null);
    this.bannerForm.reset({ isActive: true });
  }

  onSubmit() {
    if (this.bannerForm.invalid) return;

    this.isSubmitting.set(true);
    const formValue = this.bannerForm.value;
    const bannerData: Partial<SystemBanner> = {
      title: formValue.title || '',
      message: formValue.message || '',
      isActive: formValue.isActive ?? true
    };

    const currentEdit = this.editingBanner();
    if (currentEdit) {
      this.requestService.updateBanner(currentEdit.id, bannerData).subscribe({
        next: () => {
          this.loadBanners();
          this.cancelEdit();
          this.isSubmitting.set(false);
        },
        error: (err) => {
          console.error('Failed to update banner', err);
          this.isSubmitting.set(false);
        }
      });
    } else {
      this.requestService.createBanner(bannerData).subscribe({
        next: () => {
          this.loadBanners();
          this.cancelEdit();
          this.isSubmitting.set(false);
        },
        error: (err) => {
          console.error('Failed to create banner', err);
          this.isSubmitting.set(false);
        }
      });
    }
  }

  deleteBanner(id: number) {
    if (confirm('Are you sure you want to delete this banner?')) {
      this.requestService.deleteBanner(id).subscribe({
        next: () => {
          this.loadBanners();
        },
        error: (err) => console.error('Failed to delete banner', err)
      });
    }
  }

  toggleActive(banner: SystemBanner) {
    this.requestService.updateBanner(banner.id, { ...banner, isActive: !banner.isActive }).subscribe({
      next: () => this.loadBanners(),
      error: (err) => console.error('Failed to toggle banner status', err)
    });
  }
}
