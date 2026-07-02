import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../../../environment/environment';

interface AgreementTemplate {
  id: number;
  name: string;
  category?: string;
  description?: string;
  active: boolean;
  currentVersionId?: number;
}

@Component({
  selector: 'app-create-agreement',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './create.html',
  styleUrl: './create.css',
})
export class CreateAgreement implements OnInit {
  templates: AgreementTemplate[] = [];
  isLoading = true;
  creatingTemplateId: number | null = null;
  errorMessage = '';
  apiUrl = environment.apiUrl;

  private cdr = inject(ChangeDetectorRef);

  constructor(private http: HttpClient, private router: Router) {}

  ngOnInit() {
    this.loadTemplates();
  }

  loadTemplates() {
    this.isLoading = true;
    this.errorMessage = '';

    this.http.get<AgreementTemplate[]>(`${this.apiUrl}/agreements/templates/available`).subscribe({
      next: data => {
        this.templates = data.filter(template => template.active);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: err => {
        this.errorMessage = err?.error?.message || err?.error?.error || 'Unable to load templates.';
        this.isLoading = false;
      }
    });
  }

  createDocument(template: AgreementTemplate) {
    if (!template.currentVersionId) {
      this.errorMessage = 'Upload a DOCX file for this template before creating a document.';
      return;
    }

    this.creatingTemplateId = template.id;
    this.errorMessage = '';

    this.http.post<any>(`${this.apiUrl}/agreements`, { templateVersionId: template.currentVersionId }).subscribe({
      next: agreement => {
        this.creatingTemplateId = null;
        this.router.navigate(['/agreements/fill', agreement.id]);
      },
      error: err => {
        this.creatingTemplateId = null;
        this.errorMessage = err?.error?.message || err?.error?.error || 'Unable to create document.';
      }
    });
  }

  usableTemplates() {
    return this.templates.filter(template => template.currentVersionId);
  }

  setupTemplates() {
    return this.templates.filter(template => !template.currentVersionId);
  }
}
