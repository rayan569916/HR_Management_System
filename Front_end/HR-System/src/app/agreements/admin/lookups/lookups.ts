import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environment/environment';

@Component({
  selector: 'app-lookups',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './lookups.html',
  styleUrl: './lookups.css',
})
export class Lookups implements OnInit {
  groups: any[] = [];
  isLoading = true;
  apiUrl = environment.apiUrl;

  showGroupModal = false;
  editingGroup: any = null;
  groupForm = { code: '', name: '', description: '', active: true };

  showValueModal = false;
  editingValue: any = null;
  selectedGroup: any = null;
  valueForm = { value: '', label: '', displayOrder: 0, active: true };

  private cdr = inject(ChangeDetectorRef); // ← was missing entirely

  constructor(private http: HttpClient) {}

  ngOnInit() { this.loadGroups(); }

  loadGroups() {
    this.isLoading = true;
    this.http.get<any[]>(`${this.apiUrl}/admin/agreements/lookups`).subscribe({
      next: data => {
        this.groups = data;
        this.isLoading = false;
        this.cdr.detectChanges(); // ← now INSIDE the callback
      },
      error: () => {
        this.groups = [
          { id: 1, code: 'IQAMA_CATEGORY', name: 'Iqama Category', active: true, values: [
            { id: 1, value: 'TRANSFER', label: 'Transfer', displayOrder: 1, active: true },
            { id: 2, value: 'RENEWAL', label: 'Renewal', displayOrder: 2, active: true },
            { id: 3, value: 'PROFESSION_CHANGE', label: 'Profession Change', displayOrder: 3, active: true },
          ]},
          { id: 2, code: 'NATIONALITY', name: 'Nationality', active: true, values: [] },
        ];
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  openGroupModal(group?: any) {
    this.editingGroup = group || null;
    this.groupForm = group
      ? { code: group.code, name: group.name, description: group.description || '', active: group.active }
      : { code: '', name: '', description: '', active: true };
    this.showGroupModal = true;
  }

  closeGroupModal() { this.showGroupModal = false; }

  saveGroup() {
    const body = this.editingGroup
      ? this.http.put(`${this.apiUrl}/admin/agreements/lookups/${this.editingGroup.id}`, this.groupForm)
      : this.http.post(`${this.apiUrl}/admin/agreements/lookups`, this.groupForm);
    body.subscribe({ next: () => { this.closeGroupModal(); this.loadGroups(); }, error: err => console.error(err) });
  }

  openValueModal(group: any, value?: any) {
    this.selectedGroup = group;
    this.editingValue = value || null;
    this.valueForm = value
      ? { value: value.value, label: value.label, displayOrder: value.displayOrder, active: value.active }
      : { value: '', label: '', displayOrder: group.values?.length || 0, active: true };
    this.showValueModal = true;
  }

  closeValueModal() { this.showValueModal = false; }

  saveValue() {
    const body = this.editingValue
      ? this.http.put(`${this.apiUrl}/admin/agreements/lookups/values/${this.editingValue.id}`, this.valueForm)
      : this.http.post(`${this.apiUrl}/admin/agreements/lookups/${this.selectedGroup.id}/values`, this.valueForm);
    body.subscribe({ next: () => { this.closeValueModal(); this.loadGroups(); }, error: err => console.error(err) });
  }

  deleteValue(valueId: number) {
    if (!confirm('Delete this lookup value?')) return;
    this.http.delete(`${this.apiUrl}/admin/agreements/lookups/values/${valueId}`)
      .subscribe({ next: () => this.loadGroups(), error: err => console.error(err) });
  }
}
