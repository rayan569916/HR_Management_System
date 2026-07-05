import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AgreementService } from '../../../services/agreement.service';
import { ServiceRequestService } from '../../../services/service-request.service';

@Component({
  selector: 'app-category-access',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './category-access.html',
})
export class CategoryAccess implements OnInit {
  private agreementService = inject(AgreementService);
  private requestService = inject(ServiceRequestService);
  private cdr = inject(ChangeDetectorRef); // ← was missing entirely

  categories: any[] = [];
  users: any[] = [];
  accessList: any[] = [];

  isLoading = true;
  isSaving = false;
  selectedCategoryId: number | null = null;
  selectedUserId: number | null = null;
  errorMsg: string | null = null;
  successMsg: string | null = null;

  get filteredAccessList(): any[] {
    if (this.selectedCategoryId) {
      return this.accessList.filter(a => a.categoryId === this.selectedCategoryId);
    }
    return this.accessList;
  }

  ngOnInit() { this.loadAll(); }

  loadAll() {
    this.isLoading = true;

    this.agreementService.getAgreementCategory().subscribe({
      next: (cats) => {
        this.categories = cats.filter((c: any) => c.active);
        this.isLoading = false;
        this.cdr.detectChanges(); // ← now INSIDE the callback
      },
      error: () => {
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });

    this.requestService.getAllUsers().subscribe({
      next: (users) => {
        this.users = users;
        this.cdr.detectChanges(); // ← added
      }
    });

    this.loadAccess();
  }

  loadAccess() {
    this.agreementService.getAllCategoryAccess().subscribe({
      next: (list) => {
        this.accessList = list;
        this.cdr.detectChanges(); // ← added
      }
    });
  }

  grant() {
    if (!this.selectedUserId || !this.selectedCategoryId) {
      this.errorMsg = 'Please select both a user and a category.';
      return;
    }
    const alreadyGranted = this.accessList.some(
      a => a.userId === this.selectedUserId && a.categoryId === this.selectedCategoryId
    );
    if (alreadyGranted) {
      this.errorMsg = 'This user already has access to the selected category.';
      return;
    }
    this.isSaving = true;
    this.errorMsg = null;
    this.agreementService.grantCategoryAccess(this.selectedUserId, this.selectedCategoryId).subscribe({
      next: () => {
        this.isSaving = false;
        this.successMsg = 'Access granted successfully.';
        this.selectedUserId = null;
        this.selectedCategoryId = null;
        this.loadAccess();
        setTimeout(() => { this.successMsg = null; this.cdr.detectChanges(); }, 3000);
      },
      error: (err) => {
        this.isSaving = false;
        this.errorMsg = err?.error?.message ?? 'Failed to grant access.';
        this.cdr.detectChanges();
      }
    });
  }

  revoke(access: any) {
    if (!confirm(`Remove ${access.userName}'s access to "${access.categoryName}"?`)) return;
    this.agreementService.revokeCategoryAccess(access.categoryId, access.userId).subscribe({
      next: () => {
        this.successMsg = 'Access revoked.';
        this.loadAccess();
        setTimeout(() => { this.successMsg = null; this.cdr.detectChanges(); }, 3000);
      },
      error: (err) => {
        this.errorMsg = err?.error?.message ?? 'Failed to revoke access.';
        this.cdr.detectChanges();
      }
    });
  }

  categoryName(id: number): string {
    return this.categories.find(c => c.id === id)?.name ?? '—';
  }
}
