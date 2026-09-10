import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../../environment/environment';
import { PayrollService } from '../../../services/payroll.service';

@Component({
  selector: 'app-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './list.html',
  styleUrl: './list.css',
})
export class List implements OnInit {
  agreements: any[] = [];
  filtered: any[] = [];
  search = '';
  isLoading = true;
  apiUrl = environment.apiUrl;
  canDelete = false;
  payrollService = inject(PayrollService);
  private cdr = inject(ChangeDetectorRef);

  // --- new state for delete ---
  showDeleteDialog = false;
  agreementToDelete: any = null;
  isDeleting = false;

  statusColors: Record<string, string> = {
    DRAFT: 'bg-gray-100 text-gray-700',
    ADMIN_REVIEW: 'bg-indigo-100 text-indigo-700',
    CEO_REVIEW: 'bg-purple-100 text-purple-700',
    IN_PROGRESS: 'bg-blue-100 text-blue-700',
    COMPLETED: 'bg-green-100 text-green-700',
    REJECTED: 'bg-red-100 text-red-700',
    ARCHIVED: 'bg-yellow-100 text-yellow-700',
  };

  constructor(private http: HttpClient, private router: Router) { }

  ngOnInit() { 
    this.payrollService.getMyPermissions().subscribe({
      next: (response) => {
        this.canDelete = response.permissions.includes('AGREEMENT_DELETE');
      },
      error: () => {
        this.canDelete = false;
      }
    });
    this.loadAgreements(); 
  }

  loadAgreements() {
    this.isLoading = true;
    this.http.get<any[]>(`${this.apiUrl}/admin/agreements/list`).subscribe({
      next: data => {
        this.agreements = data;
        this.applyFilter();
        this.isLoading = false;
        this.cdr.detectChanges(); // ← already existed; isLoading=true before call now matters
      },
      error: () => {
        this.agreements = [
          { id: 1, templateName: 'Employment Contract', status: 'IN_PROGRESS', createdBy: 'john.doe', createdDate: new Date(), currentStage: 'HR Review' },
          { id: 2, templateName: 'NDA Agreement', status: 'COMPLETED', createdBy: 'jane.smith', createdDate: new Date(), currentStage: null },
          { id: 3, templateName: 'Remote Policy', status: 'DRAFT', createdBy: 'bob.jones', createdDate: new Date(), currentStage: null },
        ];
        this.applyFilter();
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  applyFilter() {
    const q = this.search.toLowerCase();
    this.filtered = this.agreements.filter(a =>
      a.templateName?.toLowerCase().includes(q) || a.status?.toLowerCase().includes(q)
    );
  }

  viewAgreement(id: number) { this.router.navigate(['/agreements/fill', id]); }

  downloadAgreement(row: any) {
    this.http.get(`${this.apiUrl}/agreements/${row.id}/download`, { responseType: 'blob' }).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url; link.download = `${row.templateName || 'agreement'}-${row.id}.docx`;
        link.click(); URL.revokeObjectURL(url);
      },
    });
  }

  downloadAgreementPdf(row: any) {
    this.http.get(`${this.apiUrl}/agreements/${row.id}/pdf`, { responseType: 'blob' }).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url; link.download = `${row.templateName || 'agreement'}-${row.id}.pdf`;
        link.click(); URL.revokeObjectURL(url);
      },
      error: err => console.error(err)
    });
  }

  getStatusClass(status: string) {
    return this.statusColors[status] || 'bg-gray-100 text-gray-600';
  }

  // Called when user clicks Delete on a row
  deleteAgreement(row: any) {
    this.agreementToDelete = row;
    this.showDeleteDialog = true;
  }
  cancelDelete() {
    this.showDeleteDialog = false;
    this.agreementToDelete = null;
  }
  confirmDelete() {
    if (!this.agreementToDelete) return;
    this.isDeleting = true;
    this.http.delete(`${this.apiUrl}/admin/agreements/${this.agreementToDelete.id}`).subscribe({
      next: () => {
        this.showDeleteDialog = false;
        this.agreementToDelete = null;
        this.isDeleting = false;
        this.loadAgreements(); // refresh list
      },
      error: (err) => {
        this.isDeleting = false;
        console.error('Delete failed', err);
        alert('Failed to delete agreement. ' + (err?.error?.message || 'Please try again.'));
      }
    });
  }
}
