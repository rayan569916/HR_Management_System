import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminGalleryService, AdminImage } from '../services/admin-gallery.service';
import { environment } from '../environment/environment';

@Component({
  selector: 'app-admin-gallery',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-gallery.component.html',
  styleUrls: ['./admin-gallery.component.css']
})
export class AdminGalleryComponent implements OnInit {
  private adminService = inject(AdminGalleryService);

  images = signal<AdminImage[]>([]);
  isUploading = signal<boolean>(false);
  
  // Upload Form Model
  uploadTitle = '';
  uploadDescription = '';
  uploadCategory = 'fleet';
  selectedFile: File | null = null;
  previewUrl: string | null = null;

  ngOnInit(): void {
    this.loadImages();
  }

  loadImages(): void {
    this.adminService.getAll().subscribe({
      next: (list) => this.images.set(list),
      error: (e) => console.error(e)
    });
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedFile = file;
      const reader = new FileReader();
      reader.onload = () => this.previewUrl = reader.result as string;
      reader.readAsDataURL(file);
    }
  }

  getImageUrl(path: string | null | undefined): string {
    if (!path) return '';
    if (/^https?:\/\//i.test(path)) return path;
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${environment.apiUrl}${cleanPath}`;
  }

  submitUpload(): void {
    if (!this.selectedFile || !this.uploadTitle.trim()) return;

    this.isUploading.set(true);
    this.adminService.upload(
      this.selectedFile,
      this.uploadTitle,
      this.uploadDescription,
      this.uploadCategory
    ).subscribe({
      next: () => {
        this.isUploading.set(false);
        this.selectedFile = null;
        this.previewUrl = null;
        this.uploadTitle = '';
        this.uploadDescription = '';
        this.loadImages();
      },
      error: (err) => {
        alert('Upload failed: ' + (err.error?.message || err.message));
        this.isUploading.set(false);
      }
    });
  }

  toggleActive(image: AdminImage): void {
    this.adminService.update(image.id, { isActive: !image.isActive }).subscribe({
      next: () => this.loadImages(),
      error: (e) => console.error(e)
    });
  }

  deleteImage(id: number): void {
    if (confirm('Are you sure you want to delete this promotional image?')) {
      this.adminService.delete(id).subscribe({
        next: () => this.loadImages(),
        error: (e) => console.error(e)
      });
    }
  }

  moveUp(index: number): void {
    if (index === 0) return;
    this.swapAndPersist(index, index - 1);
  }

  moveDown(index: number): void {
    const list = this.images();
    if (index === list.length - 1) return;
    this.swapAndPersist(index, index + 1);
  }

  private swapAndPersist(from: number, to: number): void {
    const list = [...this.images()];
    const temp = list[from];
    list[from] = list[to];
    list[to] = temp;

    const reorderPayload = list.map((item, idx) => ({ id: item.id, order: idx + 1 }));
    this.adminService.reorder(reorderPayload).subscribe({
      next: () => this.loadImages()
    });
  }
}
