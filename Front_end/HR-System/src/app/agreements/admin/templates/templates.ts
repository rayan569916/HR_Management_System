import { ChangeDetectorRef, Component, computed, inject, OnInit } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environment/environment';
import { AgreementService } from '../../../services/agreement.service';
import { toSignal } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-templates',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './templates.html',
  styleUrl: './templates.css',
})
export class Templates implements OnInit {
  templates: any[] = [];
  filtered: any[] = [];
  search = '';
  isLoading = true;
  showModal = false;
  editingTemplate: any = null;
  form = { name: '', category: '', description: '', active: true };
  uploadingTemplateIds = new Set<number>();
  uploadMessages: Record<number, { type: 'success' | 'error'; text: string }> = {};
  apiUrl = environment.apiUrl;
  selectedImageFile: File | null = null;

  private cdr = inject(ChangeDetectorRef);
  public agreementCategoryService = inject(AgreementService);
  public http= inject(HttpClient);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  categories = toSignal<any[]>(this.agreementCategoryService.getAgreementCategory());


  ngOnInit() { this.loadTemplates(); }

  loadTemplates() {
    this.isLoading = true;
    this.http.get<any[]>(`${this.apiUrl}/admin/agreements/templates`).subscribe({
      next: data => { 
        this.templates = data; this.applyFilter(); 
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        // Fallback mock data for UI testing when backend isn't connected
        this.templates = [
          { id: 1, name: 'Employee NDA', category: 'Legal', active: true, createdDate: new Date() },
          { id: 2, name: 'Employment Contract', category: 'HR', active: true, createdDate: new Date() },
          { id: 3, name: 'Remote Work Policy', category: 'HR', active: false, createdDate: new Date() },
        ];
        this.applyFilter();
        this.isLoading = false;
      }
    });
  }


  applyFilter() {
    const q = this.search.toLowerCase();
    this.filtered = this.templates.filter(t =>
      t.name?.toLowerCase().includes(q) || t.category?.toLowerCase().includes(q)
    );
  }

  openModal(template?: any) {
    this.editingTemplate = template || null;
    this.form = template
      ? { name: template.name, category: template.category, description: template.description, active: template.active ?? true }
      : { name: '', category: '', description: '', active: true };
    this.selectedImageFile = null;
    this.showModal = true;
  }

  closeModal() { this.showModal = false; }

  goToConfigure(templateId: number, tab?: string) {
    this.router.navigate(
      ['/agreements/admin/templates', templateId, 'configure'],
      tab ? { queryParams: { tab } } : undefined
    );
  }

  goToPlaceholders(templateId: number) {
    this.goToConfigure(templateId, 'fields');
  }

  goToSections(templateId: number) {
    this.goToConfigure(templateId, 'sections');
  }

  save() {
    const req = this.editingTemplate
      ? this.http.put<any>(`${this.apiUrl}/admin/agreements/templates/${this.editingTemplate.id}`, this.form)
      : this.http.post<any>(`${this.apiUrl}/admin/agreements/templates`, this.form);
    req.subscribe({ 
      next: (response) => { 
        if (this.selectedImageFile) {
          const id = response?.id || this.editingTemplate?.id;
          if (id) {
            this.uploadImage(id);
            return;
          }
        }
        this.closeModal();
        this.cdr.detectChanges();
        if (!this.editingTemplate && response?.id) {
          this.goToConfigure(response.id);
          return;
        }
        this.loadTemplates(); 
      }, 
        error: err => console.error(err) 
      });
  }

  onImageSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selectedImageFile = input.files[0];
    } else {
      this.selectedImageFile = null;
    }
  }

  uploadImage(templateId: number) {
    if (!this.selectedImageFile) return;
    const formData = new FormData();
    formData.append('file', this.selectedImageFile);
    this.http.post(`${this.apiUrl}/admin/agreements/templates/${templateId}/image`, formData).subscribe({
      next: () => {
        this.closeModal();
        this.cdr.detectChanges();
        this.loadTemplates();
      },
      error: err => {
        console.error('Image upload failed', err);
        this.closeModal();
        this.cdr.detectChanges();
        this.loadTemplates();
      }
    });
  }

  archive(template: any) {
    if (!confirm(`Archive "${template.name}"?`)) return;
    this.http.delete(`${this.apiUrl}/admin/agreements/templates/${template.id}/archive`)
      .subscribe({ next: () => this.loadTemplates(), error: err => console.error(err) });
  }

  uploadTemplateDocx(template: any, event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const templateId = template.id;
    if (!templateId) {
      this.uploadMessages[templateId] = { type: 'error', text: 'Save the template before uploading a file.' };
      input.value = '';
      return;
    }

    if (!file.name.toLowerCase().endsWith('.docx')) {
      this.uploadMessages[templateId] = { type: 'error', text: 'Only .docx files are supported.' };
      input.value = '';
      return;
    }

    const body = new FormData();
    body.append('file', file);
    this.uploadingTemplateIds.add(templateId);
    this.uploadMessages[templateId] = { type: 'success', text: 'Uploading...' };

    this.http.post<any>(`${this.apiUrl}/admin/agreements/templates/${templateId}/docx`, body).subscribe({
      next: response => {
        this.uploadMessages[templateId] = {
          type: 'success',
          text: response?.message || 'Template file uploaded.'
        };
        input.value = '';
        this.uploadingTemplateIds.delete(templateId);
        this.loadTemplates();
      },
      error: err => {
        this.uploadMessages[templateId] = {
          type: 'error',
          text: err?.error?.message || err?.error?.error || 'Upload failed.'
        };
        input.value = '';
        this.uploadingTemplateIds.delete(templateId);
      }
    });
  }

  isUploading(templateId: number) {
    return this.uploadingTemplateIds.has(templateId);
  }

  getDownloadUrl(template: any) {
    return `${this.apiUrl}/admin/agreements/templates/${template.id}/docx`;
  }

  downloadTemplateDocx(template: any) {
    this.http.get(this.getDownloadUrl(template), { responseType: 'blob' }).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${template.name || 'agreement-template'}.docx`;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: err => {
        this.uploadMessages[template.id] = {
          type: 'error',
          text: err?.error?.message || err?.error?.error || 'Download failed.'
        };
      }
    });
  }
}
